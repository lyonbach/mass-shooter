# Currently we use AWS Lambda for serverless deployment
import base64
import json
import logging
import os
import time
import uuid

import boto3
from boto3.dynamodb.conditions import Key
from botocore.exceptions import ClientError

logger = logging.getLogger()
logger.setLevel(logging.INFO)

table = boto3.resource("dynamodb").Table(os.environ["TABLE_NAME"])

MAX_SCORE = 10_000_000


def response(status, data):
    return {
        "statusCode": status,
        "headers": {
            "Content-Type": "application/json",
            "Cache-Control": "no-store",
        },
        "body": json.dumps(data),
    }


def submit_score(event):
    body = event.get("body") or ""

    if event.get("isBase64Encoded"):
        try:
            body = base64.b64decode(body, validate=True).decode("utf-8")
        except (ValueError, UnicodeDecodeError):
            return response(400, {"error": "Invalid request body"})

    if not isinstance(body, str) or len(body) > 4096:
        return response(400, {"error": "Invalid or oversized request body"})

    try:
        data = json.loads(body)
    except (ValueError, TypeError):
        return response(400, {"error": "Body must be valid JSON"})

    if not isinstance(data, dict):
        return response(400, {"error": "Body must be a JSON object"})

    name = data.get("name")
    score = data.get("score")

    if not isinstance(name, str):
        return response(400, {"error": "name must be a string"})

    name = name.strip()

    if not 1 <= len(name) <= 16 or not name.isprintable():
        return response(
            400,
            {"error": "name must contain 1-16 printable characters"},
        )

    # Use type(...) to reject booleans as well as floats and strings.
    if type(score) is not int or not 0 <= score <= MAX_SCORE:
        return response(
            400,
            {"error": f"score must be an integer from 0 to {MAX_SCORE}"},
        )

    submission_id = uuid.uuid4().hex
    player_key = name.casefold()
    try:
        table.update_item(
            Key={
                "leaderboard": "main",
                "entry": f"player#{player_key}",
            },
            UpdateExpression=(
                "SET #name = :name, #score = :score, updated_at = :now"
            ),
            ConditionExpression=(
                "attribute_not_exists(#score) OR #score < :score"
            ),
            ExpressionAttributeNames={
                "#name": "name",
                "#score": "score",
            },
            ExpressionAttributeValues={
                ":name": name,
                ":score": score,
                ":now": int(time.time()),
            },
        )

    except ClientError as error:
        if error.response["Error"]["Code"] == "ConditionalCheckFailedException":
            return response(
                200,
                {
                    "ok": True,
                    "updated": False,
                    "message": "Existing best score is equal or higher",
                },
            )
        raise

    return response(
        200,
        {
            "ok": True,
            "updated": True,
            "name": name,
            "score": score,
        },
    )

def get_scores(event):
    parameters = event.get("queryStringParameters") or {}

    try:
        limit = int(parameters.get("limit", "10"))
    except (ValueError, TypeError):
        return response(400, {"error": "limit must be an integer"})

    if not 1 <= limit <= 100:
        return response(400, {"error": "limit must be between 1 and 100"})

    query_parameters = {
        "KeyConditionExpression": (
            Key("leaderboard").eq("main")
            & Key("entry").begins_with("player#")
        ),
        "ConsistentRead": True,
    }

    items = []

    while True:
        result = table.query(**query_parameters)
        items.extend(result.get("Items", []))

        last_key = result.get("LastEvaluatedKey")
        if not last_key:
            break

        query_parameters["ExclusiveStartKey"] = last_key

    items.sort(
        key=lambda item: (
            -int(item["score"]),
            item["name"].casefold(),
        )
    )

    return response(
        200,
        {
            "scores": [
                {
                    "name": item["name"],
                    "score": int(item["score"]),
                }
                for item in items[:limit]
            ]
        },
    )


def lambda_handler(event, context):
    method = (
        event.get("requestContext", {})
        .get("http", {})
        .get("method", "")
        .upper()
    )
    path = event.get("rawPath", "/").rstrip("/") or "/"

    try:
        if path == "/scores":
            if method == "POST":
                return submit_score(event)
            if method == "GET":
                return get_scores(event)
            return response(405, {"error": "Method not allowed"})

        return response(404, {"error": "Not found"})

    except ClientError:
        logger.exception("DynamoDB operation failed")
        return response(503, {"error": "Score service temporarily unavailable"})
