#!/usr/bin/env node
import { StdioServerTransport } from "@modelcontextprotocol/server/stdio";
import { createServer } from "./server.js";

const server = createServer();
// Protocol data is the only stdout content; never log input or credentials.
server.server.onerror = () => {};
process.stdin.once("end", () => {
  void server.close();
});
process.once("SIGTERM", () => {
  void server.close().finally(() => process.exit(0));
});
process.once("SIGINT", () => {
  void server.close().finally(() => process.exit(0));
});
try {
  await server.connect(new StdioServerTransport());
} catch {
  process.stderr.write("msgmcp local adapter unavailable\n");
  process.exitCode = 1;
}
