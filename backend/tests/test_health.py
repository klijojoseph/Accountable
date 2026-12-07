def test_health_reports_ok(client):
    assert client.get("/api/health").json() == {"status": "ok"}
