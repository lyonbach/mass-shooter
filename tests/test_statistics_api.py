import importlib.util
import json
import os
import csv
import tempfile
import unittest
import uuid
from pathlib import Path
from unittest.mock import patch

import boto3
from botocore.exceptions import ClientError
from fastapi import HTTPException


ROOT = Path(__file__).resolve().parents[1]
os.environ.setdefault("TABLE_NAME", "test")


def load_module(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


class Table:
    name = "test"

    def __init__(self):
        self.items = {}
        self.leaderboard = {}

    def get_item(self, Key, **kwargs):
        item = self.items.get((Key["pk"], Key["sk"]))
        return {"Item": item} if item else {}

    def put_item(self, Item, **kwargs):
        self.items[(Item["pk"], Item["sk"])] = Item

    def update_item(self, Key, ExpressionAttributeValues, **kwargs):
        self.leaderboard[Key["sk"]] = ExpressionAttributeValues[":score"]


def snapshot(run_id, **changes):
    run = {
        "id": run_id, "sequence": 1, "difficulty": "normal", "finished": False,
        "deaths": 0, "flightTime": 0, "score": 0, "clearedWaveScore": 0,
        "highestWave": 1, "kills": {}, "lowestHealthPercent": 100,
        "barrelsDestroyed": 0, "cratesDestroyed": 0, "powerupsCollected": 0,
        "cannonShots": 0, "cannonHits": 0, "rocketsFired": 0,
        "missilesAvoided": 0, "damageTaken": 0, "completedWaves": 0,
        "damageFreeWaves": 0, "lowHealthWaves": 0, "cannonOnlyWaves": 0,
        "rocketOnlyWaves": 0, "bestCannonStreak": 0, "bestRocketStreak": 0,
        "mostKillsWithOneShot": 0,
    }
    return {**run, **changes}


class LambdaStatisticsTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        with patch.object(boto3, "resource"), patch.object(boto3, "client"):
            cls.api = load_module("statistics_lambda", ROOT / "server/lambda.py")

    def setUp(self):
        self.table = Table()
        self.api.table = self.table
        self.session = {"user_id": "player", "username": "pilot"}
        self.session_patch = patch.object(self.api, "_get_session", return_value=self.session)
        self.session_patch.start()
        self.addCleanup(self.session_patch.stop)
        self.clock_patch = patch.object(self.api.time, "time", return_value=1000)
        self.clock_patch.start()
        self.addCleanup(self.clock_patch.stop)

    def put(self, run):
        return self.api.put_statistics({"body": json.dumps(run)}, run["id"])

    def permit(self, run_id, user="player"):
        self.table.items[(f"user#{user}", f"run-permit#{run_id}")] = {"created_at": 900}

    def test_registered_run_publishes_and_finished_run_cannot_be_replaced(self):
        run_id = str(uuid.uuid4())
        self.permit(run_id)
        run = snapshot(run_id, sequence=2, finished=True, score=210, clearedWaveScore=210,
                       completedWaves=1, kills={"tank": 1}, flightTime=20)
        self.assertEqual(self.put(run)["statusCode"], 200)
        self.assertEqual(self.table.leaderboard, {"player#player": 210})
        self.assertEqual(self.put(run)["statusCode"], 200)
        self.assertEqual(self.put({**run, "sequence": 3, "score": 300})["statusCode"], 409)

    def test_legacy_and_other_users_permits_cannot_publish(self):
        run_id = str(uuid.uuid4())
        self.permit(run_id, user="other")
        run = snapshot(run_id, finished=True, score=999999, completedWaves=1)
        del run["clearedWaveScore"]
        self.assertEqual(self.put(run)["statusCode"], 200)
        self.assertEqual(self.table.leaderboard, {})

    def test_registered_runs_reject_implausible_scores_time_and_wave_skips(self):
        run_id = str(uuid.uuid4())
        self.permit(run_id)
        for changes in (
            {"score": 1, "clearedWaveScore": 1, "completedWaves": 1, "highestWave": 3},
            {"flightTime": 106},
            {"score": 100001, "kills": {"tank": 1}},
            {"score": 1_000_000, "kills": {"tank": 100}},
            {"score": 1_000_000_000, "clearedWaveScore": 1_000_000_000,
             "completedWaves": 1_000_000_000, "highestWave": 1_000_000_000},
        ):
            with self.subTest(changes=changes):
                self.assertEqual(self.put(snapshot(run_id, **changes))["statusCode"], 422)
        legacy = snapshot(run_id)
        del legacy["clearedWaveScore"]
        self.assertEqual(self.put(legacy)["statusCode"], 422)

    def test_registration_is_atomic_and_rate_limited(self):
        with patch.object(self.api.dynamodb, "transact_write_items") as transact:
            response = self.api.start_statistics_run({})
            self.assertEqual(response["statusCode"], 200)
            run_id = json.loads(response["body"])["id"]
            self.assertEqual(uuid.UUID(run_id).version, 4)
            items = transact.call_args.kwargs["TransactItems"]
            self.assertEqual(items[1]["Put"]["Item"]["sk"]["S"], f"run-permit#{run_id}")
            self.assertEqual(items[0]["Update"]["ExpressionAttributeValues"][":limit"], {"N": "60"})
            transact.side_effect = ClientError({
                "Error": {"Code": "TransactionCanceledException", "Message": "limited"},
                "CancellationReasons": [{"Code": "ConditionalCheckFailed"}],
            }, "TransactWriteItems")
            self.assertEqual(self.api.start_statistics_run({})["statusCode"], 429)

    def test_wave_bounds_allow_all_current_spawn_plans(self):
        with (ROOT / "levels.csv").open(newline="") as file:
            levels = list(csv.DictReader(file))
        total_kills = 0
        for wave in range(1, 151):
            if wave <= len(levels):
                count = int(levels[wave - 1]["enemyCount"])
            elif wave % 5 == 0:
                count = 5 + wave // 2
            else:
                count = 4 + wave * 2
            total_kills += round(count * 1.2) + 2
            run = snapshot(str(uuid.uuid4()), highestWave=wave, completedWaves=wave - 1,
                           flightTime=2 * wave, kills={"tank": total_kills})
            self.assertTrue(self.api._plausible_ranked_run(run, {"created_at": -1000}), wave)

    def test_score_bound_allows_maximum_current_kill_rewards(self):
        with (ROOT / "enemies.csv").open(newline="") as file:
            for enemy in csv.DictReader(file):
                points = int(enemy["points"])
                if enemy["type"] == "boss":
                    points *= 5
                self.assertLessEqual(points * 5 * 1.5, 100_000, enemy["type"])


class MockStatisticsTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.temp = tempfile.TemporaryDirectory()
        with patch.dict(os.environ, {"BLACKOUT_STATISTICS_DB": str(Path(cls.temp.name) / "db.sqlite3")}):
            cls.api = load_module("mock_statistics", ROOT / "scripts/mock_statistics.py")
        with cls.api.connect() as db:
            db.execute("INSERT INTO users VALUES (?, ?, ?, ?)", ("player", "pilot", "salt", "hash"))

    @classmethod
    def tearDownClass(cls):
        cls.temp.cleanup()

    def test_registered_and_unregistered_runs(self):
        api = self.api
        with patch.object(api.time, "time", return_value=1000):
            run_id = api.start_run("player")["id"]
            api.save_run(uuid.UUID(run_id), api.Run(**snapshot(
                run_id, score=210, clearedWaveScore=210, completedWaves=1, kills={"tank": 1}
            )), "player")
            self.assertEqual(api.scores(10)["scores"][0]["score"], 210)
            other = str(uuid.uuid4())
            api.save_run(uuid.UUID(other), api.Run(**snapshot(
                other, score=900000, clearedWaveScore=900000, completedWaves=1
            )), "player")
            self.assertEqual(api.scores(10)["scores"][0]["score"], 210)
            with self.assertRaises(HTTPException) as error:
                api.save_run(uuid.UUID(run_id), api.Run(**snapshot(
                    run_id, sequence=2, flightTime=6
                )), "player")
            self.assertEqual(error.exception.status_code, 422)

    def test_start_rate_limit_resets_on_next_hour(self):
        api = self.api
        with patch.object(api.time, "time", return_value=7200):
            for _ in range(60):
                api.start_run("player")
            with self.assertRaises(HTTPException) as error:
                api.start_run("player")
            self.assertEqual(error.exception.status_code, 429)
        with patch.object(api.time, "time", return_value=10800):
            self.assertIn("id", api.start_run("player"))


if __name__ == "__main__":
    unittest.main()
