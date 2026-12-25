import { operatorEndpoints } from "@/services/operatorSession";

test("accepts encrypted endpoints on the same station", () => {
  expect(operatorEndpoints("https://192.168.42.1:8000/", "wss://192.168.42.1:8765")).toEqual({
    origin: "https://192.168.42.1:8000", socket: "wss://192.168.42.1:8765",
  });
});

test("rejects cleartext and mixed stations before sending credentials", () => {
  expect(() => operatorEndpoints("http://station.local:8000", "wss://station.local:8765")).toThrow();
  expect(() => operatorEndpoints("https://station.local:8000", "wss://other.local:8765")).toThrow();
  expect(() => operatorEndpoints("https://station.local:8000", "wss://station.local@other.local:8765")).toThrow();
});
