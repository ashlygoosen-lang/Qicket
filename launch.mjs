import { service } from "./server.mjs";
import { spawn } from "node:child_process";
import { join } from "node:path";
const app = service();
const host = process.argv.includes("--wifi") ? (process.env.HOST || "127.0.0.1") : "127.0.0.1";
app.on("error", (e) => {
  console.error(
    e.code === "EADDRINUSE"
      ? "Close the running Qicket server before opening this one."
      : "Cannot start the API at " +
          host +
          ". Check the PC address or launch the local dashboard instead.",
  );
  process.exitCode = 1;
});
app.listen(4000, host, () => {
  console.log(
    "Qicket API running on " + host + ":4000. Keep this window open.",
  );
  app.admin.listen(0, "127.0.0.1", () => {
    const link =
      "http://127.0.0.1:" + app.admin.address().port + "/#" + app.adminKey;
    console.log(
      "Private dashboard link for this session only. Keep it secret.\n" + link,
    );
    if (
      process.platform === "win32" &&
      !process.argv.includes("--no-browser")
    ) {
      const child = spawn(
        join(process.env.SystemRoot, "System32", "rundll32.exe"),
        ["url.dll,FileProtocolHandler", link],
        { windowsHide: true, stdio: "ignore" },
      );
      child.on("error", () =>
        console.log("Copy the link above into a browser on this PC."),
      );
      child.unref();
    }
  });
});
