"""Stream a cited answer from POST /v1/ask/stream."""

from korzy import KorzyClient

with KorzyClient() as client:
    for event in client.ask_stream(
        question="Does this property have public water and sewer, and are there cleanup sites nearby?",
        address="2304 Hillsborough St, Raleigh, NC",
    ):
        if event["event"] == "delta":
            print(event["data"].get("text", ""), end="", flush=True)
        elif event["event"] == "done":
            print("\n\nCitations:", event["data"].get("citations"))
            print("Credits spent:", event["data"].get("credits"))
        elif event["event"] == "error":
            print("\nStream error:", event["data"])
