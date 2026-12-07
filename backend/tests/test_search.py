from app.search import MAX_QUERY_LENGTH


def _names(results: list[dict]) -> list[str]:
    return [item["name"] for item in results]


def _org(client, name: str, industry: str | None = None) -> int:
    return client.post(
        "/api/organizations", json={"name": name, "industry": industry}
    ).json()["id"]


def test_finds_part_of_a_name_in_any_case(client):
    _org(client, "Acme Corp")
    _org(client, "ACME Logistics")
    _org(client, "Northwind")

    found = client.get("/api/search", params={"q": "acme"}).json()
    assert _names(found["organizations"]) == ["ACME Logistics", "Acme Corp"]

    found = client.get("/api/search", params={"q": "CORP"}).json()
    assert _names(found["organizations"]) == ["Acme Corp"]


def test_finds_an_organization_a_contact_and_a_deal(client):
    _org(client, "Helix Foods")
    client.post("/api/contacts", json={"name": "Helix Person"})
    client.post("/api/deals", json={"name": "Helix pilot", "value_cents": 100_00})

    found = client.get("/api/search", params={"q": "helix"}).json()
    assert _names(found["organizations"]) == ["Helix Foods"]
    assert _names(found["contacts"]) == ["Helix Person"]
    assert _names(found["deals"]) == ["Helix pilot"]


def test_percent_and_underscore_are_plain_characters(client):
    _org(client, "100% Fresh")
    _org(client, "Plain Name")
    _org(client, "a_b")
    _org(client, "axb")

    assert _names(
        client.get("/api/search", params={"q": "%"}).json()["organizations"]
    ) == ["100% Fresh"]
    assert _names(
        client.get("/api/search", params={"q": "_"}).json()["organizations"]
    ) == ["a_b"]
    assert _names(
        client.get("/api/search", params={"q": "a_b"}).json()["organizations"]
    ) == ["a_b"]


def test_a_backslash_is_a_plain_character(client):
    _org(client, "C:\\Share")
    _org(client, "Share")

    found = client.get("/api/search", params={"q": "\\"}).json()
    assert _names(found["organizations"]) == ["C:\\Share"]


def test_each_group_shows_at_most_five_results(client):
    for index in range(7):
        _org(client, f"Shared {index}")

    found = client.get("/api/search", params={"q": "shared"}).json()
    assert _names(found["organizations"]) == [f"Shared {index}" for index in range(5)]


def test_each_result_has_its_detail_line(client):
    _org(client, "Detail Co", industry="Logistics")
    organization_id = client.get("/api/search", params={"q": "detail"}).json()[
        "organizations"
    ][0]["id"]
    client.post(
        "/api/contacts",
        json={"name": "Detail Person", "organization_id": organization_id},
    )
    client.post("/api/contacts", json={"name": "Loose Detail"})
    client.post(
        "/api/deals",
        json={"name": "Detail deal", "value_cents": 1_00, "stage": "Proposal"},
    )

    found = client.get("/api/search", params={"q": "detail"}).json()
    assert found["organizations"][0]["detail"] == "Logistics"
    details = {item["name"]: item["detail"] for item in found["contacts"]}
    assert details == {"Detail Person": "Detail Co", "Loose Detail": ""}
    assert found["deals"][0]["detail"] == "Proposal"


def test_an_empty_or_blank_query_returns_empty_groups(client):
    _org(client, "Acme")
    empty = {"organizations": [], "contacts": [], "deals": []}
    assert client.get("/api/search", params={"q": ""}).json() == empty
    assert client.get("/api/search", params={"q": "   "}).json() == empty
    assert client.get("/api/search").json() == empty


def test_a_query_over_the_limit_is_refused(client):
    response = client.get("/api/search", params={"q": "x" * (MAX_QUERY_LENGTH + 1)})
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "validation_error"


def test_search_needs_a_token(anonymous_client):
    response = anonymous_client.get("/api/search", params={"q": "acme"})
    assert response.status_code == 401
