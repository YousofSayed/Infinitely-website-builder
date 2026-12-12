const fs = require("node:fs");
const path = require("node:path");
const { app } = require("electron");
const { secureHandle } = require("./ipc-security.cjs");

const GPU_MODES = new Set([
  "auto",
  "integrated",
  "dedicated",
]);


const gpuPreferencePath = path.join(
  app.getPath("userData"),
  "gpu-preference.json"
);

function readGpuPreference() {
  try {
    const saved = JSON.parse(
      fs.readFileSync(gpuPreferencePath, "utf8")
    );

    if (GPU_MODES.has(saved.mode)) {
      return saved.mode;
    }
  } catch {

  }

  return "auto";
}

function saveGpuPreference(mode) {
  if (!GPU_MODES.has(mode)) {
    throw new Error("Invalid GPU preference.");
  }

  const tempPath = `${gpuPreferencePath}.tmp`;

  fs.writeFileSync(
    tempPath,
    JSON.stringify({ mode }, null, 2),
    "utf8"
  );

  fs.renameSync(tempPath, gpuPreferencePath);
}


const initialGpuMode = readGpuPreference();

if (initialGpuMode === "integrated") {
  app.commandLine.appendSwitch("force_low_power_gpu");
} else if (initialGpuMode === "dedicated") {
  app.commandLine.appendSwitch("force_high_performance_gpu");
}



secureHandle("gpu:get-preference", () => {
  return readGpuPreference();
});

secureHandle("gpu:get-info", async () => {
  try {
    const info = await app.getGPUInfo("basic");

    const vendorNames = {
      0x10de: "NVIDIA",
      0x8086: "Intel",
      0x1002: "AMD",
      0x1414: "Microsoft",
      0x10005: "Apple",
    };

    const devices = (info.gpuDevice || []).map((gpu) => ({
      vendorId: gpu.vendorId,
      deviceId: gpu.deviceId,
      vendor:
        vendorNames[gpu.vendorId] ||
        `Unknown vendor (0x${Number(gpu.vendorId)
          .toString(16)
          .padStart(4, "0")})`,
      active: Boolean(gpu.active),
    }));

    return {
      ok: true,
      devices,
      featureStatus: app.getGPUFeatureStatus(),
      hardwareAcceleration: app.isHardwareAccelerationEnabled(),
    };
  } catch (error) {
    return {
      ok: false,
      error: error.message,
      devices: [],
    };
  }
});

secureHandle("gpu:set-preference", (_event, mode) => {
  if (!GPU_MODES.has(mode)) {
    throw new Error("Invalid GPU preference.");
  }

  const currentMode = readGpuPreference();

  if (currentMode === mode) {
    return {
      ok: true,
      changed: false,
      mode,
    };
  }

  saveGpuPreference(mode);


  setTimeout(() => {
    app.relaunch();
    app.exit(0);
  }, 500);

  return {
    ok: true,
    changed: true,
    mode,
    restarting: true,
  };
});
