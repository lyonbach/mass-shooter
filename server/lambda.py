# Currently we use AWS Lambda for serverless deployment
import base64
import hashlib
import hmac
import json
import logging
import math
import os
import re
import secrets
import time
import uuid

import boto3
from boto3.dynamodb.conditions import Key
from boto3.dynamodb.types import TypeSerializer
from botocore.exceptions import ClientError

logger = logging.getLogger()
logger.setLevel(logging.INFO)

table = boto3.resource("dynamodb").Table(os.environ["TABLE_NAME"])
dynamodb = boto3.client("dynamodb")
serializer = TypeSerializer()

SESSION_LIFETIME = 86400
RUN_STARTS_PER_HOUR = 60
PASSWORD_ITERATIONS = 600_000
STATISTICS_COUNTS = {
    "sequence", "score", "highestWave", "barrelsDestroyed", "cratesDestroyed",
    "powerupsCollected", "cannonShots", "cannonHits", "rocketsFired", "missilesAvoided",
    "completedWaves", "damageFreeWaves", "lowHealthWaves", "cannonOnlyWaves",
    "rocketOnlyWaves", "bestCannonStreak", "bestRocketStreak", "mostKillsWithOneShot",
}
STATISTICS_AMOUNTS = {"flightTime", "damageTaken", "lowestHealthPercent"}
STATISTICS_ENEMIES = {
    "tank", "drone", "artillery", "kamikaze", "aa", "rocketSemi", "rocketCarrier", "rocketCarrierHeavy", "warpig", "frmFighter", "boss", "commander", "otrera", "penthesilea", "quarryCrawler", "quarryDozer",
    "skiTank", "empDrone", "hovercraft", "kari", "borealis",
}
LEGACY_JET_TYPES = {"a10": "warpig", "f16": "frmFighter"}
RANKED_SCORE_MULTIPLIERS = {"easy": 3, "normal": 4, "hard": 6}
RANKED_SPAWN_FACTORS = {"easy": 8, "normal": 10, "hard": 12}
# Configured reinforcement counts from levels.csv, before difficulty scaling.
RANKED_MAP_REINFORCEMENTS = [
12, 16, 20, 24, 14, 30, 34, 38, 42, 22, 48, 52, 56, 60, 60, 30, 30, 30, 30, 34, 38, 42, 22,
48, 52, 56, 60, 60, 64, 64, 30, 30, 30, 30, 34, 38, 42, 22, 48, 52, 56, 60, 60, 64, 64,
64, 64, 68, 68, 70, 70, 72, 72, 74, 74, 76, 76, 78, 78, 80,
64, 66, 68, 68, 70, 70, 72, 72, 74, 74, 76, 76, 78, 78, 80
]
# Base points from enemies.csv; the commander uses the boss's base points.
RANKED_ENEMY_POINTS = {
    "tank": 110, "drone": 140, "artillery": 200, "kamikaze": 160, "aa": 250,
    "rocketCarrier": 275, "rocketCarrierHeavy": 400, "rocketSemi": 300,
    "boss": 2500, "commander": 2500, "otrera": 2500, "penthesilea": 2500, "quarryCrawler": 2500, "quarryDozer": 2500, "warpig": 450, "frmFighter": 550,
    "skiTank": 130, "empDrone": 180, "hovercraft": 240, "kari": 3000, "borealis": 5000,
}

PRIVATE_BADGE_IDS = {"badge_of_shame"}

BADGE_RULES = [
    {"id": "barrel_buster", "metric": "barrelsDestroyed", "threshold": 10},
    {"id": "keg_crusher", "metric": "barrelsDestroyed", "threshold": 50},
    {"id": "inferno_architect", "metric": "barrelsDestroyed", "threshold": 250},
    {"id": "pyromaniac", "metric": "barrelsDestroyed", "threshold": 500},
    {"id": "birthday_kid", "metric": "cratesDestroyed", "threshold": 10},
    {"id": "crate_pirate", "metric": "cratesDestroyed", "threshold": 50},
    {"id": "supply_officer", "metric": "cratesDestroyed", "threshold": 100},
    {"id": "cargo_crusher", "metric": "cratesDestroyed", "threshold": 250},
    {"id": "loot_king", "metric": "cratesDestroyed", "threshold": 500},
    {"id": "death_and_back", "metric": "lowHealthWaves", "threshold": 1},
    {"id": "untouchable", "metric": "damageFreeWaves", "threshold": 1},
    {"id": "cannoner_private", "metric": "bestCannonStreak", "threshold": 1},
    {"id": "cannoner_sergeant", "metric": "bestCannonStreak", "threshold": 5},
    {"id": "cannoner_colonel", "metric": "bestCannonStreak", "threshold": 10},
    {"id": "cannoner_major", "metric": "bestCannonStreak", "threshold": 20},
    {"id": "cannoner_general", "metric": "bestCannonStreak", "threshold": 30},
    {"id": "rocketeer_commando", "metric": "bestRocketStreak", "threshold": 1},
    {"id": "rocketeer_pilot", "metric": "bestRocketStreak", "threshold": 5},
    {"id": "rocketeer_bombardier", "metric": "bestRocketStreak", "threshold": 10},
    {"id": "rocketeer_warhead", "metric": "bestRocketStreak", "threshold": 20},
    {"id": "rocketeer_armageddon", "metric": "bestRocketStreak", "threshold": 30}
]

# Endpoints
AUTH_WHO_AMI_ENDPOINT = "/auth/me"
SCORES_ENDPOINT = "/scores"
SIGNUP_ENDPOINT = "/auth/register"
LOGIN_ENDPOINT = "/auth/login"
LOGOUT_ENDPOINT = "/auth/logout"
STATISTICS_ENDPOINT = "/statistics"
STATISTICS_START_RUN_ENDPOINT = "/statistics/runs"
STATISTICS_RUNS_ENDPOINT = "/statistics/runs/"
TEST_ACCESS_ENDPOINT = "/test-access"

def _response(status, data):
    return {
        "statusCode": status,
        "headers": {
            "Content-Type": "application/json",
            "Cache-Control": "no-store",
        },
        "body": json.dumps(data),
    }

def _read_request_body(event):
    body = event.get("body") or ""

    if not isinstance(body, str):
        return None, _response(400, {"error": "Invalid request body"})

    if event.get("isBase64Encoded"):
        try:
            body = base64.b64decode(body, validate=True).decode("utf-8")
        except (ValueError, UnicodeDecodeError):
            return None, _response(400, {"error": "Invalid request body"})

    if not isinstance(body, str) or len(body) > 4096:
        return None, _response(400, {"error": "Invalid or oversized request body"})

    try:
        data = json.loads(body)
    except (ValueError, TypeError):
        return None, _response(400, {"error": "Body must be valid JSON"})

    if not isinstance(data, dict):
        return None, _response(400, {"error": "Body must be a JSON object"})

    return data, None

def _get_user_by_username(username):
    try:
        response = table.get_item(
            Key={"pk": f"account#{username.lower()}", "sk": "profile"}
        )
    except ClientError as error:
        logger.error("DynamoDB error: %s", error)
        raise
    return response.get("Item")

def _hash_password(password, salt, iterations):
    return hashlib.pbkdf2_hmac(
        "sha256", password.encode("utf-8"), bytes.fromhex(salt), int(iterations)
    ).hex()

def _hash_token(token):
    return hashlib.sha256(token.encode("utf-8")).hexdigest()

def _generate_token():
    token = secrets.token_urlsafe(32)
    token_hash = _hash_token(token)
    return token, token_hash

def _get_token_from_event(event):
    headers = event.get("headers") or {}
    auth_header = next(
        (value for name, value in headers.items() if name.lower() == "authorization"),
        "",
    )
    if not isinstance(auth_header, str):
        return None
    parts = auth_header.split()
    if len(parts) != 2 or parts[0].lower() != "bearer":
        return None
    return parts[1]


def register_account(event):
    data, error = _read_request_body(event)
    if error is not None:
        return error

    username = data.get("username")
    password = data.get("password")
    if set(data) != {"username", "password"}:
        return _response(422, {"error": "Provide only username and password"})
    if not isinstance(username, str) or not re.fullmatch(r"[A-Za-z0-9_-]{3,32}", username):
        return _response(
            422,
            {"error": "username must contain 3-32 ASCII letters, digits, _ or -"},
        )
    if not isinstance(password, str) or not 10 <= len(password) <= 128:
        return _response(422, {"error": "password must contain 10-128 characters"})
    try:
        password_bytes = password.encode("utf-8")
    except UnicodeEncodeError:
        return _response(422, {"error": "password must contain valid Unicode characters"})

    username = username.lower()
    user_id = str(uuid.uuid4())
    salt = secrets.token_hex(16)
    password_hash = _hash_password(password, salt, PASSWORD_ITERATIONS)
    token, token_hash = _generate_token()
    now = int(time.time())
    account = {
        "pk": f"account#{username.lower()}",
        "sk": "profile",
        "user_id": user_id,
        "username": username,
        "password_salt": salt,
        "password_hash": password_hash,
        "password_iterations": PASSWORD_ITERATIONS,
        "created_at": now,
    }
    session = {
        "pk": f"session#{token_hash}",
        "sk": "profile",
        "user_id": user_id,
        "username": username,
        "created_at": now,
        "expires": now + SESSION_LIFETIME,
    }
    try:
        dynamodb.transact_write_items(
            ClientRequestToken=user_id,
            TransactItems=[
                {
                    "Put": {
                        "TableName": table.name,
                        "Item": {key: serializer.serialize(value) for key, value in item.items()},
                        "ConditionExpression": "attribute_not_exists(#pk) AND attribute_not_exists(#sk)",
                        "ExpressionAttributeNames": {"#pk": "pk", "#sk": "sk"},
                    }
                }
                for item in (account, session)
            ],
        )
    except ClientError as error:
        reasons = error.response.get("CancellationReasons", [])
        if (
            error.response["Error"]["Code"] == "TransactionCanceledException"
            and reasons
            and reasons[0].get("Code") == "ConditionalCheckFailed"
        ):
            return _response(409, {"error": "Callsign unavailable"})
        raise

    return _response(200, {"token": token, "user": {"id": user_id, "username": username}})

def login_account(event):
    data, error = _read_request_body(event)
    if error is not None:
        return error
    username = data.get("username")
    if isinstance(username, str):
        username = username.lower()
    password = data.get("password")

    if not isinstance(username, str):
        return _response(422, {"error": "username must be a string"})
    if not isinstance(password, str):
        return _response(422, {"error": "password must be a string"})

    username = username.strip()
    if not 1 <= len(username) <= 32 or not username.isprintable():
        return _response(422, {"error": "username must contain 1-32 printable characters"})

    if not 10 <= len(password) <= 128:
        return _response(422, {"error": "password must contain 10-128 characters"})

    user = _get_user_by_username(username)
    if user is None:
        return _response(401, {"error": "Invalid username or password"})

    salt = user["password_salt"]
    stored_hash = user["password_hash"]
    iterations = user["password_iterations"]
    password_hash = _hash_password(password, salt, iterations)
    if not hmac.compare_digest(password_hash, stored_hash):
        return _response(401, {"error": "Invalid username or password"})

    token, token_hash = _generate_token()
    now = int(time.time())
    session = {
        "pk": f"session#{token_hash}",
        "sk": "profile",
        "user_id": user["user_id"],
        "username": username,
        "created_at": now,
        "expires": now + SESSION_LIFETIME,
    }
    try:
        table.put_item(
            Item=session,
            ConditionExpression="attribute_not_exists(#pk) AND attribute_not_exists(#sk)",
            ExpressionAttributeNames={"#pk": "pk", "#sk": "sk"},
        )
    except ClientError as error:
        if error.response["Error"]["Code"] == "ConditionalCheckFailedException":
            return _response(503, {"error": "Service temporarily unavailable"})
        raise

    return _response(200, {"token": token, "user": {"id": user["user_id"], "username": username}})

def logout_account(event):
    token = _get_token_from_event(event)
    if not token:
        return _response(401, {"error": "Unauthorized"})

    token_hash = _hash_token(token)
    try:
        table.delete_item(
            Key={"pk": f"session#{token_hash}", "sk": "profile"},
            ConditionExpression="attribute_exists(#pk) AND attribute_exists(#sk)",
            ExpressionAttributeNames={"#pk": "pk", "#sk": "sk"},
        )
    except ClientError as error:
        if error.response["Error"]["Code"] == "ConditionalCheckFailedException":
            return _response(401, {"error": "Unauthorized"})
        raise

    return _response(200, {"message": "Logged out successfully"})

def _get_session(event):
    token = _get_token_from_event(event)
    if not token:
        return None
    session = table.get_item(
        Key={"pk": f"session#{_hash_token(token)}", "sk": "profile"},
        ConsistentRead=True,
    ).get("Item")
    if not session or session["expires"] <= time.time():
        return None
    return session


def _query_items(partition, prefix):
    parameters = {
        "KeyConditionExpression": Key("pk").eq(partition) & Key("sk").begins_with(prefix),
        "ConsistentRead": True,
    }
    items = []
    while True:
        result = table.query(**parameters)
        items.extend(result.get("Items", []))
        last_key = result.get("LastEvaluatedKey")
        if not last_key:
            return items
        parameters["ExclusiveStartKey"] = last_key


def get_current_account(event):
    session = _get_session(event)
    if session is None:
        return _response(401, {"error": "Unauthorized"})
    return _response(200, {
        "user": {"id": session["user_id"], "username": session["username"]},
    })


def _canonical_kills(kills):
    result = {}
    for enemy, count in kills.items():
        enemy = LEGACY_JET_TYPES.get(enemy, enemy)
        result[enemy] = result.get(enemy, 0) + count
    return result


def _read_run_snapshot(snapshot):
    data = json.loads(snapshot)
    data.setdefault("cannonHits", 0)
    data.setdefault("mostKillsWithOneShot", 0)
    data["kills"] = _canonical_kills(data["kills"])
    return data


def _get_statistics(event):
    session = _get_session(event)
    if session is None:
        return _response(401, {"error": "Unauthorized"})
    items = _query_items(f"user#{session['user_id']}", "run#")
    return _response(200, {
        "runs": [_read_run_snapshot(item["snapshot"]) for item in items],
        "badges": _get_badges(session["user_id"]),
    })


def _get_badges(user_id, *, public=False):
    return [
        {"id": item["badge_id"], "earnedAt": int(item["earned_at"])}
        for item in _query_items(f"user#{user_id}", "badge#")
        if not public or item["badge_id"] not in PRIVATE_BADGE_IDS
    ]


def _award_badge(user_id, badge_id, run_id):
    try:
        table.put_item(
            Item={
                "pk": f"user#{user_id}",
                "sk": f"badge#{badge_id}",
                "badge_id": badge_id,
                "earned_at": int(time.time()),
                "rule_version": 1,
                "run_id": run_id,
            },
            ConditionExpression="attribute_not_exists(#pk)",
            ExpressionAttributeNames={"#pk": "pk"},
        )
    except ClientError as error:
        if error.response["Error"]["Code"] != "ConditionalCheckFailedException":
            raise


def _award_badges(session, data):
    for rule in BADGE_RULES:
        if data[rule["metric"]] >= rule["threshold"]:
            _award_badge(session["user_id"], rule["id"], data["id"])


def _get_scores(event):
    parameters = event.get("queryStringParameters") or {}
    try:
        limit = int(parameters.get("limit", "10"))
    except (ValueError, TypeError):
        return _response(400, {"error": "limit must be an integer"})
    if not 1 <= limit <= 100:
        return _response(400, {"error": "limit must be between 1 and 100"})
    items = _query_items("leaderboard#main", "player#")
    items.sort(key=lambda item: (-int(item["score"]), item["name"].casefold(), item["sk"]))
    return _response(200, {"scores": [
        {
            "name": item["name"], "score": int(item["score"]),
            "badges": _get_badges(item["sk"].removeprefix("player#"), public=True),
        } for item in items[:limit]
    ]})


def _publish_best_score(session, data):
    score = data["clearedWaveScore"]
    if not score:
        return
    try:
        table.update_item(
            Key={"pk": "leaderboard#main", "sk": f"player#{session['user_id']}"},
            UpdateExpression="SET #name = :name, #score = :score",
            ConditionExpression="attribute_not_exists(#score) OR #score < :score",
            ExpressionAttributeNames={"#name": "name", "#score": "score"},
            ExpressionAttributeValues={":name": session["username"], ":score": score},
        )
    except ClientError as error:
        if error.response["Error"]["Code"] != "ConditionalCheckFailedException":
            raise


def start_statistics_run(event):
    session = _get_session(event)
    if session is None:
        return _response(401, {"error": "Unauthorized"})
    data, error = _read_request_body(event)
    if error is not None:
        return error
    difficulty = data.get("difficulty")
    if difficulty not in ("easy", "normal", "hard"):
        return _response(422, {"error": "Invalid difficulty"})

    now = int(time.time())
    hour = now // 3600
    run_id = str(uuid.uuid4())
    player = f"user#{session['user_id']}"
    try:
        dynamodb.transact_write_items(TransactItems=[
            {"Update": {
                "TableName": table.name,
                "Key": {"pk": {"S": player}, "sk": {"S": f"run-starts#{hour}"}},
                "UpdateExpression": "SET #expires = :until ADD #count :one",
                "ConditionExpression": "attribute_not_exists(#count) OR #count < :limit",
                "ExpressionAttributeNames": {"#expires": "expires", "#count": "count"},
                "ExpressionAttributeValues": {
                    ":until": {"N": str((hour + 1) * 3600)}, ":one": {"N": "1"},
                    ":limit": {"N": str(RUN_STARTS_PER_HOUR)},
                },
            }},
            {"Put": {
                "TableName": table.name,
                "Item": {key: serializer.serialize(value) for key, value in {
                    "pk": player, "sk": f"run-permit#{run_id}",
                    "created_at": now, "difficulty": difficulty,
                }.items()},
                "ConditionExpression": "attribute_not_exists(pk)",
            }},
        ])
    except ClientError as error:
        reasons = error.response.get("CancellationReasons", [])
        if (error.response["Error"]["Code"] == "TransactionCanceledException"
                and reasons and reasons[0].get("Code") == "ConditionalCheckFailed"):
            return _response(429, {"error": "Too many run starts; try again later"})
        raise
    return _response(200, {"id": run_id})


def _plausible_ranked_run(data, permit, received_at):
    if "clearedWaveScore" not in data or data["difficulty"] != permit.get("difficulty"):
        return False
    waves, highest = data["completedWaves"], data["highestWave"]
    if not waves <= highest <= waves + 1:
        return False
    # Each cleared wave has a 2.4s spawn delay and at least a 1.4s clear delay.
    if data["flightTime"] < 3.5 * waves or data["flightTime"] > received_at - int(permit["created_at"]) + 5:
        return False
    kills = data["kills"]
    commander = kills.get("commander", 0)
    muskie = kills.get("quarryCrawler", 0)
    dozer = kills.get("quarryDozer", 0)
    penthesilea = kills.get("penthesilea", 0)
    kari = kills.get("kari", 0)
    borealis = kills.get("borealis", 0)

    # Named bosses return at the same waves each time the map list repeats.
    def reached(*boss_waves):
        return sum(max(0, (highest - wave) // len(RANKED_MAP_REINFORCEMENTS) + 1) for wave in boss_waves)

    # Older clients could encounter Muskie at 35, but never alongside the new Crawler before 45.
    if (commander > int(highest >= 15) or dozer > reached(35, 40) or muskie > reached(45) + int(highest >= 35 and not reached(45))
            or muskie + dozer > reached(35, 40, 45)
            or penthesilea > reached(30)
            or kari > reached(50, 55)
            or borealis > reached(60)
            or commander + muskie + dozer + penthesilea + kari + borealis + kills.get("boss", 0) + kills.get("otrera", 0) > highest // 5):
        return False
    maps = min(highest, len(RANKED_MAP_REINFORCEMENTS))
    factor = RANKED_SPAWN_FACTORS[data["difficulty"]]
    reinforcements = sum((count * factor + 5) // 10 for count in RANKED_MAP_REINFORCEMENTS[:maps])
    # Later waves use at most ceil((4 + 4 * wave) * 1.2) reinforcements.
    reinforcements += 6 * (highest - maps) + 5 * (highest * (highest + 1) - maps * (maps + 1)) // 2
    if sum(kills.values()) > reinforcements + highest // 5 + max(0, highest - 2):
        return False
    multiplier = RANKED_SCORE_MULTIPLIERS[data["difficulty"]]
    kill_points = sum(count * ((RANKED_ENEMY_POINTS[enemy] * 5 * multiplier + 2) // 4)
                      for enemy, count in kills.items())
    # The current wave's bonus can be earned before it is marked cleared.
    wave_points = 25 * multiplier
    return (data["score"] <= kill_points + wave_points * highest * (highest + 1) // 2
            and data["clearedWaveScore"] <= kill_points + wave_points * waves * (waves + 1) // 2)


def _sync_ranked_statistics(session, data, permit, received_at):
    if not permit:
        return {}
    if received_at is None or not _plausible_ranked_run(data, permit, received_at):
        logger.info("Ranked statistics failed plausibility checks for run %s", data["id"])
        return {"rankingRejected": True, "fuckoff": True}
    _award_badges(session, data)
    _publish_best_score(session, data)
    return {}


def put_statistics(event, run_id):
    session = _get_session(event)
    if session is None:
        return _response(401, {"error": "Unauthorized"})

    data, error = _read_request_body(event)
    if error is not None:
        return error

    try:
        canonical_id = str(uuid.UUID(run_id))
        body_id = str(uuid.UUID(data.get("id", "")))
    except (ValueError, TypeError, AttributeError):
        return _response(422, {"error": "Invalid run ID"})

    if body_id != canonical_id:
        return _response(422, {"error": "Run ID mismatch"})
    data = {**data, "id": canonical_id}
    data.setdefault("cannonHits", 0)
    data.setdefault("mostKillsWithOneShot", 0)
    fields = STATISTICS_COUNTS | STATISTICS_AMOUNTS | {
        "id", "difficulty", "finished", "deaths", "kills",
    }

    if set(data) - {"clearedWaveScore"} != fields:
        return _response(422, {"error": "Missing or unknown statistics fields"})

    for key in STATISTICS_COUNTS:
        if type(data[key]) is not int or not 0 <= data[key] <= 1_000_000_000:
            return _response(422, {"error": f"{key} must be a non-negative integer up to 1000000000"})

    if "clearedWaveScore" in data:
        score = data["clearedWaveScore"]
        if type(score) is not int or not 0 <= score <= data["score"] or (score and not data["completedWaves"]):
            return _response(422, {"error": "Invalid cleared wave score"})

    for key in STATISTICS_AMOUNTS:
        value = data[key]
        maximum = 100 if key == "lowestHealthPercent" else 1_000_000_000
        if type(value) not in (int, float) or not 0 <= value <= maximum or not math.isfinite(value):
            return _response(422, {"error": f"Invalid {key}"})
        data[key] = float(value)

    if data["difficulty"] not in ("easy", "normal", "hard") or type(data["finished"]) is not bool:
        return _response(422, {"error": "Invalid difficulty or finished flag"})

    if type(data["deaths"]) is not int or data["deaths"] not in (0, 1) or (data["deaths"] and not data["finished"]):
        return _response(422, {"error": "Invalid death count or unfinished fatal run"})

    kills = data["kills"]
    if not isinstance(kills, dict) or any(
        key not in STATISTICS_ENEMIES | LEGACY_JET_TYPES.keys() or type(value) is not int or not 0 <= value <= 1_000_000_000
        for key, value in kills.items()
    ):
        return _response(422, {"error": "Invalid kills by enemy type"})
    kills = data["kills"] = _canonical_kills(kills)

    if any(value > 1_000_000_000 for value in kills.values()):
        return _response(422, {"error": "Invalid kills by enemy type"})

    if data["cannonHits"] > data["cannonShots"]:
        return _response(422, {"error": "cannonHits exceeds cannonShots"})

    if data["mostKillsWithOneShot"] > sum(kills.values()):
        return _response(422, {"error": "mostKillsWithOneShot exceeds total kills"})

    for key in (
        "damageFreeWaves", "lowHealthWaves", "cannonOnlyWaves", "rocketOnlyWaves",
        "bestCannonStreak", "bestRocketStreak",
    ):
        if data[key] > data["completedWaves"]:
            return _response(422, {"error": f"{key} exceeds completedWaves"})

    snapshot = json.dumps(data, sort_keys=True, separators=(",", ":"), allow_nan=False)
    key = {"pk": f"user#{session['user_id']}", "sk": f"run#{canonical_id}"}
    permit = table.get_item(
        Key={**key, "sk": f"run-permit#{canonical_id}"}, ConsistentRead=True,
    ).get("Item")
    received_at = int(time.time())
    # Compare-and-swap prevents concurrent requests from replacing a newer snapshot.
    for _ in range(3):
        previous = table.get_item(Key=key, ConsistentRead=True).get("Item")
        if previous:
            previous_data = _read_run_snapshot(previous["snapshot"])
            if previous["sequence"] == data["sequence"] and previous_data != data:
                return _response(409, {"error": "Conflicting snapshot sequence"})
            if previous["sequence"] >= data["sequence"]:
                ranking = _sync_ranked_statistics(session, previous_data, permit, previous.get("received_at"))
                return _response(200, {"saved": True, "sequence": int(previous["sequence"]), **ranking})
            if previous_data["finished"]:
                return _response(409, {"error": "Run already finished"})
        parameters = {
            "Item": {**key, "sequence": data["sequence"], "snapshot": snapshot, "received_at": received_at},
            "ExpressionAttributeNames": {"#pk": "pk"},
            "ConditionExpression": "attribute_not_exists(#pk)",
        }
        if previous:
            parameters["ConditionExpression"] = "#sequence = :previous"
            parameters["ExpressionAttributeValues"] = {":previous": previous["sequence"]}
            parameters["ExpressionAttributeNames"] = {"#sequence": "sequence"}
        try:
            table.put_item(**parameters)
        except ClientError as error:
            if error.response["Error"]["Code"] != "ConditionalCheckFailedException":
                raise
            continue
        ranking = _sync_ranked_statistics(session, data, permit, received_at)
        return _response(200, {"saved": True, "sequence": data["sequence"], **ranking})
    return _response(503, {"error": "Concurrent statistics update; retry the snapshot"})


def request_test_access(event):
    if _get_session(event) is not None:
        return _response(403, {"error": "Test access requests are for anonymous players"})
    data, error = _read_request_body(event)
    if error is not None:
        return error
    name = data.get("name")
    name = name.strip() if isinstance(name, str) else ""
    if set(data) != {"name", "email"}:
        return _response(422, {"error": "Name and email are required"})
    if not 1 <= len(name) <= 64 or not name.isprintable():
        return _response(422, {"error": "Enter a name of 1–64 characters"})
    email = data["email"]
    email = email.strip() if isinstance(email, str) else ""
    domain_label = r"[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?"
    if len(email) > 254 or not re.fullmatch(rf"[A-Za-z0-9.!#$%&'*+/=?^_`{{|}}~-]+@{domain_label}(?:\.{domain_label})*", email):
        return _response(422, {"error": "Enter a valid email address"})
    sender = os.environ.get("TEST_ACCESS_FROM")
    recipient = os.environ.get("TEST_ACCESS_TO")
    source_ip = event.get("requestContext", {}).get("http", {}).get("sourceIp")
    if not sender or not recipient or not source_ip:
        logger.error("Test access email configuration or request source is missing")
        return _response(503, {"error": "Test access requests are unavailable"})

    now = int(time.time())
    source = hashlib.sha256(source_ip.encode("utf-8")).hexdigest()
    hour, day = now // 3600, now // 86400
    limits = [(f"source#{source}#{hour}", (hour + 1) * 3600, 1), (f"daily#{day}", (day + 1) * 86400, 30)]
    try:
        dynamodb.transact_write_items(TransactItems=[
            {"Update": {
                "TableName": table.name,
                "Key": {"pk": {"S": "test-access#limit"}, "sk": {"S": key}},
                "UpdateExpression": "SET #expires = :until ADD #count :one",
                "ConditionExpression": "attribute_not_exists(#count) OR #count < :maximum",
                "ExpressionAttributeNames": {"#expires": "expires", "#count": "count"},
                "ExpressionAttributeValues": {":until": {"N": str(until)}, ":one": {"N": "1"},
                    ":maximum": {"N": str(maximum)}},
            }}
            for key, until, maximum in limits
        ])
    except ClientError as error:
        if any(reason.get("Code") == "ConditionalCheckFailed" for reason in error.response.get("CancellationReasons", [])):
            return _response(429, {"error": "Too many test access requests"})
        raise

    try:
        boto3.client("sesv2").send_email(
            FromEmailAddress=sender,
            Destination={"ToAddresses": [recipient]},
            Content={"Simple": {
                "Subject": {"Data": "Blackout Protocol test access request"},
                "Body": {"Text": {"Data": f"The user {name} wants to try Blackout Protocol.\n\nEmail: {email}", "Charset": "UTF-8"}},
            }},
        )
    except ClientError:
        logger.exception("Test access email could not be sent")
        return _response(503, {"error": "Test access email could not be sent"})
    return _response(200, {"sent": True})


def lambda_handler(event, context):
    method = (
        event.get("requestContext", {})
        .get("http", {})
        .get("method", "")
        .upper()
    )
    path = event.get("rawPath", "/").rstrip("/") or "/"

    try:
        if path == TEST_ACCESS_ENDPOINT:
            if method == "POST":
                return request_test_access(event)
            return _response(405, {"error": "Method not allowed"})
        if path == AUTH_WHO_AMI_ENDPOINT:
            if method == "GET":
                return get_current_account(event)
            return _response(405, {"error": "Method not allowed"})
        if path == SCORES_ENDPOINT:
            if method == "GET":
                return _get_scores(event)
            return _response(405, {"error": "Method not allowed"})
        if path == SIGNUP_ENDPOINT:
            if method == "POST":
                return register_account(event)
            return _response(405, {"error": "Method not allowed"})
        if path == LOGIN_ENDPOINT:
            if method == "POST":
                return login_account(event)
            return _response(405, {"error": "Method not allowed"})
        if path == LOGOUT_ENDPOINT:
            if method == "POST":
                return logout_account(event)
            return _response(405, {"error": "Method not allowed"})
        if path == STATISTICS_ENDPOINT:
            if method == "GET":
                return _get_statistics(event)
            return _response(405, {"error": "Method not allowed"})
        if path == STATISTICS_START_RUN_ENDPOINT:
            if method == "POST":
                return start_statistics_run(event)
            return _response(405, {"error": "Method not allowed"})
        if path.startswith(STATISTICS_RUNS_ENDPOINT):
            if method == "PUT":
                return put_statistics(event, path[len(STATISTICS_RUNS_ENDPOINT):])
            return _response(405, {"error": "Method not allowed"})

        return _response(404, {"error": "Not found"})

    except ClientError:
        logger.exception("DynamoDB operation failed")
        return _response(503, {"error": "Service temporarily unavailable"})
