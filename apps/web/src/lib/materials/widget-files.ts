import { packMaterialZip, type ZipEntry } from "./pack";
import { flatPosterPng } from "./poster";
import { posterColor } from "./widget-options";

export interface WidgetFiles {
  html: string;
  script: string;
  poster: Buffer;
}

export const packWidgetZip = (files: WidgetFiles): Buffer => {
  const entries: ZipEntry[] = [
    { name: "index.html", body: Buffer.from(files.html, "utf8") },
    { name: "app.js", body: Buffer.from(files.script, "utf8") },
    { name: "poster.png", body: files.poster },
  ];
  return packMaterialZip(entries);
};

export const widgetPoster = (style: "classroom" | "lab"): Buffer =>
  flatPosterPng(posterColor(style));
