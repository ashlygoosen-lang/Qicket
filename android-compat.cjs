const fs = require("fs");
for (const [path, before, after] of [
  [
    "node_modules/@react-native/gradle-plugin/settings.gradle.kts",
    'version("0.5.0")',
    'version("1.0.0")',
  ],
  [
    "node_modules/react-native-purchases/android/build.gradle",
    "gradle:8.13.2",
    "gradle:8.12.0",
  ],
])
  if (fs.existsSync(path))
    fs.writeFileSync(
      path,
      fs.readFileSync(path, "utf8").replace(before, after),
    );
