import type { Category } from "@/lib/catalog";
import { describe, expect, it } from "vitest";
import { parseMaterialCatalog } from "./metadata";

const categories: Category[] = [
  {
    id: "physics",
    name: "Physics",
    subcategories: [{ id: "mechanics", name: "Mechanics" }],
  },
  {
    id: "biology",
    name: "Biology",
    subcategories: [{ id: "botany", name: "Botany" }],
  },
];

describe("parseMaterialCatalog", () => {
  it("accepts an empty subject", () => {
    expect(parseMaterialCatalog({}, categories)).toEqual({
      categoryId: null,
      subcategoryId: null,
    });
  });

  it("accepts a subcategory that belongs to the category", () => {
    expect(
      parseMaterialCatalog(
        { categoryId: "physics", subcategoryId: "mechanics" },
        categories,
      ),
    ).toEqual({ categoryId: "physics", subcategoryId: "mechanics" });
  });

  it("accepts a category with no subcategory", () => {
    expect(parseMaterialCatalog({ categoryId: "physics" }, categories)).toEqual({
      categoryId: "physics",
      subcategoryId: null,
    });
  });

  it("rejects a subcategory from another category", () => {
    expect(
      parseMaterialCatalog({ categoryId: "physics", subcategoryId: "botany" }, categories),
    ).toEqual({ error: "Subcategory is not in that category" });
  });

  it("rejects a subcategory with no category", () => {
    expect(parseMaterialCatalog({ subcategoryId: "mechanics" }, categories)).toEqual({
      error: "Choose a category for that subcategory",
    });
  });
});
