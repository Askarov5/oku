import type { Lesson } from "@oku/db";
import { describe, expect, it } from "vitest";
import {
  lessonAllowsPublicView,
  teacherCanAccess,
  teacherCanMutate,
} from "./lesson-service";

const lesson = (
  fields: Pick<Lesson, "isSample" | "teacherId" | "access">,
): Lesson => fields as Lesson;

describe("teacherCanMutate", () => {
  it("is false for a sample lesson", () => {
    expect(
      teacherCanMutate({ isSample: true, teacherId: "owner" }, "owner"),
    ).toBe(false);
  });

  it("is false for another teacher's lesson", () => {
    expect(
      teacherCanMutate({ isSample: false, teacherId: "owner" }, "other"),
    ).toBe(false);
  });

  it("is true for the owner", () => {
    expect(
      teacherCanMutate({ isSample: false, teacherId: "owner" }, "owner"),
    ).toBe(true);
  });
});

describe("teacherCanAccess", () => {
  it("is true for a sample lesson", () => {
    expect(
      teacherCanAccess(
        lesson({ isSample: true, teacherId: "owner", access: "private" }),
        "other",
      ),
    ).toBe(true);
  });

  it("is true for the owner", () => {
    expect(
      teacherCanAccess(
        lesson({ isSample: false, teacherId: "owner", access: "draft" }),
        "owner",
      ),
    ).toBe(true);
  });

  it("is false for another teacher", () => {
    expect(
      teacherCanAccess(
        lesson({ isSample: false, teacherId: "owner", access: "private" }),
        "other",
      ),
    ).toBe(false);
  });
});

describe("lessonAllowsPublicView", () => {
  it("is true for a sample and for a public lesson", () => {
    expect(
      lessonAllowsPublicView({ isSample: true, access: "draft" }),
    ).toBe(true);
    expect(
      lessonAllowsPublicView({ isSample: false, access: "public" }),
    ).toBe(true);
  });

  it("is false for a draft and for a private lesson", () => {
    expect(
      lessonAllowsPublicView({ isSample: false, access: "draft" }),
    ).toBe(false);
    expect(
      lessonAllowsPublicView({ isSample: false, access: "private" }),
    ).toBe(false);
  });
});
