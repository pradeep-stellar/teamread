import { describe, expect, it, vi } from "vitest";
import { purgeArticlesForSubscription } from "./subscription-cleanup";

type Row = { id: string };

function mockDb(rows: Row[]) {
  const deletedUpvoteIds: string[] = [];
  const deletedArticleIds: string[] = [];
  let keptCount = 0;

  const selectStmt = {
    bind: () => ({
      all: async () => ({ results: rows }),
    }),
  };

  const countStmt = {
    bind: () => ({
      first: async () => ({ n: keptCount }),
    }),
  };

  const inboxDeleteStmt = {
    bind: () => ({
      run: async () => ({}),
    }),
  };

  return {
    deletedUpvoteIds,
    deletedArticleIds,
    setKeptCount(n: number) {
      keptCount = n;
    },
    prepare(sql: string) {
      if (sql.includes("SELECT a.id")) return selectStmt;
      if (sql.includes("DELETE FROM article_upvotes")) {
        return {
          bind: (...ids: string[]) => ({
            run: async () => {
              deletedUpvoteIds.push(...ids);
            },
          }),
        };
      }
      if (sql.includes("DELETE FROM articles WHERE")) {
        return {
          bind: (...ids: string[]) => ({
            run: async () => {
              deletedArticleIds.push(...ids);
            },
          }),
        };
      }
      if (sql.includes("DELETE FROM inbox_messages")) return inboxDeleteStmt;
      if (sql.includes("SELECT COUNT(*)")) return countStmt;
      throw new Error(`Unexpected SQL: ${sql}`);
    },
    async batch(stmts: Array<{ run: () => Promise<unknown> }>) {
      for (const stmt of stmts) {
        await stmt.run();
      }
    },
  } as unknown as D1Database & {
    deletedUpvoteIds: string[];
    deletedArticleIds: string[];
    setKeptCount: (n: number) => void;
  };
}

describe("purgeArticlesForSubscription", () => {
  it("deletes articles that are not favorited or archived", async () => {
    const db = mockDb([{ id: "a1" }, { id: "a2" }]);
    db.setKeptCount(1);

    const result = await purgeArticlesForSubscription(db, "sub-1");

    expect(result).toEqual({ articles_deleted: 2, articles_kept: 1 });
    expect(db.deletedUpvoteIds).toEqual(["a1", "a2"]);
    expect(db.deletedArticleIds).toEqual(["a1", "a2"]);
  });

  it("skips article deletion when none qualify", async () => {
    const db = mockDb([]);
    db.setKeptCount(3);

    const batch = vi.spyOn(db, "batch");
    const result = await purgeArticlesForSubscription(db, "sub-1");

    expect(result).toEqual({ articles_deleted: 0, articles_kept: 3 });
    expect(batch).not.toHaveBeenCalled();
  });
});