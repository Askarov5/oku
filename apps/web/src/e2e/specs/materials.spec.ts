import { TINY_PNG, writeMaterialBundle } from "../fixtures/material-bundle";
import { test } from "../fixtures/test";

const adminToken = process.env.ADMIN_TOKEN ?? "dev-admin-token";

const stamp = (): string => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

test("admin can upload, publish, and delete a teaching material", async ({
  adminMaterials,
}, testInfo) => {
  const name = `E2E pendulum ${stamp()}`;
  const zipPath = testInfo.outputPath("pendulum.zip");
  await writeMaterialBundle(zipPath, [
    {
      name: "index.html",
      body: "<!doctype html><title>Pendulum</title><p>The mass swings.</p>",
    },
    { name: "poster.png", body: TINY_PNG },
  ]);

  let created = false;
  try {
    await adminMaterials.signIn(adminToken);
    await adminMaterials.uploadBundle({
      name,
      description: "A mass on a string.",
      zipPath,
    });
    created = true;
    await adminMaterials.expectDraft(name);
    await adminMaterials.publish(name);
    await adminMaterials.deleteMaterial(name);
    created = false;
  } finally {
    if (created) await adminMaterials.removeIfPresent(name);
  }
});

test("admin sees an error when the bundle has no index.html", async ({
  adminMaterials,
}, testInfo) => {
  const name = `E2E broken ${stamp()}`;
  const zipPath = testInfo.outputPath("broken.zip");
  await writeMaterialBundle(zipPath, [{ name: "poster.png", body: TINY_PNG }]);

  try {
    await adminMaterials.signIn(adminToken);
    await adminMaterials.uploadBundle({
      name,
      description: "Missing the page.",
      zipPath,
    });
    await adminMaterials.expectBundleRejected("index.html");
  } finally {
    await adminMaterials.removeIfPresent(name);
  }
});
