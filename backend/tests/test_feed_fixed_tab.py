# Feed open/fixed tab split (PENDING_VERIFICATION -> Fixed tab) + closure voting from feed
import os
import random
import pytest
import requests
from pymongo import MongoClient

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL").rstrip("/")
API = f"{BASE_URL}/api"
_mongo = MongoClient(os.environ.get("MONGO_URL", "mongodb://localhost:27017"))[os.environ.get("DB_NAME", "solvenet")]


def login(phone, pw):
    r = requests.post(f"{API}/auth/login", json={"phone": phone, "password": pw})
    assert r.status_code == 200, r.text
    return r.json()


@pytest.fixture(scope="module")
def citizen():
    d = login("9100000001", "demo1234")
    return {"h": {"Authorization": f"Bearer {d['token']}"}, "user": d["user"]}


@pytest.fixture(scope="module")
def test_citizen(citizen):
    """TEST_ citizen at Asha's home pin; removed (with its votes, reverting counters) at teardown."""
    pin = citizen["user"]["homePin"]
    phone = "9" + "".join(random.choice("0123456789") for _ in range(9))
    r = requests.post(f"{API}/auth/register", json={"name": "TEST_Neighbour", "phone": phone, "password": "test12345",
                                                     "homeLat": pin["lat"], "homeLng": pin["lng"], "consent": True,
                                                     "optedInForNearby": True})
    assert r.status_code == 200, r.text
    d = r.json()
    yield {"h": {"Authorization": f"Bearer {d['token']}"}, "id": d["user"]["id"]}
    fields = {"report": ("voteSummary", {"confirm": "confirms", "fake": "fakes", "cannot_verify": "cannotVerify"}),
              "closure": ("closureVotes", {"fixed": "fixed", "not_fixed": "notFixed", "cannot_verify": "cannotVerify"})}
    for v in list(_mongo.votes.find({"voterId": d["user"]["id"]})):
        s, m = fields[v["phase"]]
        _mongo.tickets.update_one({"id": v["ticketId"]}, {"$inc": {f"{s}.{m[v['value']]}": -1}})
        _mongo.votes.delete_one({"_id": v["_id"]})
    _mongo.notifications.delete_many({"userId": d["user"]["id"]})
    _mongo.users.delete_one({"id": d["user"]["id"]})


def feed(h, state, **kw):
    r = requests.get(f"{API}/feed", params={"state": state, **kw}, headers=h)
    assert r.status_code == 200, r.text
    return r.json()


class TestFeedState:
    def test_open_excludes_pending_and_verified(self, citizen):
        items = feed(citizen["h"], "open")["items"]
        ids = [i["id"] for i in items]
        assert "INC-1011" not in ids
        assert all(i["status"] != "PENDING_VERIFICATION" and not i["status"].startswith("VERIFIED") for i in items)
        assert len(items) > 0

    @pytest.mark.parametrize("sort", ["newest", "priority", "nearest"])
    def test_open_sorts_exclude_pending(self, citizen, sort):
        ids = [i["id"] for i in feed(citizen["h"], "open", sort=sort)["items"]]
        assert "INC-1011" not in ids and "INC-1009" not in ids

    def test_fixed_order(self, citizen):
        items = feed(citizen["h"], "fixed")["items"]
        ids = [i["id"] for i in items]
        print(ids, [i["status"] for i in items])
        assert ids[0] == "INC-1011"
        assert "INC-1009" in ids and "INC-1010" in ids
        waiting = [i for i in items if i["status"] == "PENDING_VERIFICATION"]
        assert items[:len(waiting)] == waiting
        fixed = [i for i in items if i["status"].startswith("VERIFIED")]
        ts = [i["fixedAt"] for i in fixed]
        assert ts == sorted(ts, reverse=True)

    def test_fixed_card_shapes(self, citizen):
        items = {i["id"]: i for i in feed(citizen["h"], "fixed")["items"]}
        w = items["INC-1011"]
        assert w["phase"] == "closure" and w["fixed"] is False and w["myVote"] is None
        assert w["closurePhoto"] and w["closurePhoto"]["url"]
        assert w["photos"][0]["url"]
        for k in ("INC-1009", "INC-1010"):
            assert items[k]["fixed"] is True and items[k]["closurePhoto"]["url"]

    def test_invalid_state(self, citizen):
        r = requests.get(f"{API}/feed", params={"state": "bogus"}, headers=citizen["h"])
        assert r.status_code == 422

    def test_fixed_pagination_cursor(self, citizen):
        d = feed(citizen["h"], "fixed")
        if d["nextCursor"]:
            d2 = feed(citizen["h"], "fixed", cursor=d["nextCursor"])
            assert not set(i["id"] for i in d["items"]) & set(i["id"] for i in d2["items"])

    def test_requires_auth(self):
        r = requests.get(f"{API}/feed", params={"state": "fixed"})
        assert r.status_code in (401, 403)


class TestClosureVote:
    def test_test_citizen_sees_inc1011(self, test_citizen):
        ids = [i["id"] for i in feed(test_citizen["h"], "fixed")["items"]]
        assert ids and ids[0] == "INC-1011"

    def test_vote_fixed_and_persist(self, test_citizen):
        before = _mongo.tickets.find_one({"id": "INC-1011"})["closureVotes"].get("fixed", 0) if _mongo.tickets.find_one({"id": "INC-1011"}).get("closureVotes") else 0
        r = requests.post(f"{API}/tickets/INC-1011/vote", json={"phase": "closure", "value": "fixed", "channel": "feed"}, headers=test_citizen["h"])
        assert r.status_code == 200, r.text
        assert r.json()["alreadyVoted"] is False and r.json()["vote"]["value"] == "fixed"
        after = _mongo.tickets.find_one({"id": "INC-1011"})["closureVotes"]["fixed"]
        assert after == before + 1
        item = next(i for i in feed(test_citizen["h"], "fixed")["items"] if i["id"] == "INC-1011")
        assert item["myVote"] == "fixed"
        # second vote is final
        r2 = requests.post(f"{API}/tickets/INC-1011/vote", json={"phase": "closure", "value": "not_fixed", "channel": "feed"}, headers=test_citizen["h"])
        assert r2.status_code == 200 and r2.json()["alreadyVoted"] is True and r2.json()["vote"]["value"] == "fixed"

    def test_wrong_value_for_phase(self, test_citizen):
        r = requests.post(f"{API}/tickets/INC-1011/vote", json={"phase": "closure", "value": "confirm", "channel": "feed"}, headers=test_citizen["h"])
        assert r.status_code == 422

    def test_closure_vote_on_verified_rejected(self, test_citizen):
        r = requests.post(f"{API}/tickets/INC-1009/vote", json={"phase": "closure", "value": "fixed", "channel": "feed"}, headers=test_citizen["h"])
        assert r.status_code == 409

    def test_report_vote_open_tab(self, test_citizen):
        items = feed(test_citizen["h"], "open")["items"]
        tgt = next((i for i in items if i["id"] == "INC-1005"), None) or next(i for i in items if not i["mine"] and not i["myVote"])
        r = requests.post(f"{API}/tickets/{tgt['id']}/vote", json={"phase": "report", "value": "confirm", "channel": "feed"}, headers=test_citizen["h"])
        assert r.status_code == 200, r.text
        item = next(i for i in feed(test_citizen["h"], "open")["items"] if i["id"] == tgt["id"])
        assert item["myVote"] == "confirm"
