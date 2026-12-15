import { afterEach, describe, expect, it, vi } from "vitest";
import { lookUpCe } from "./bondCes";

afterEach(() => vi.unstubAllGlobals());

describe("lookUpCe", () => {
  it("reads fixed bond points from Atlas", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
      collectionNo: 100,
      name: "Heroic Portrait: Altria Pendragon",
      originalName: "英霊肖像:アルトリア・ペンドラゴン",
      cost: 5,
      skills: [{
        detail: "クエストクリア時に得られる絆を50増やす",
        functions: [{
          funcType: "servantFriendshipUp",
          svals: [{ AddCount: 50 }],
        }],
      }],
    }), { status: 200 })));

    await expect(lookUpCe(100)).resolves.toMatchObject({
      cost: 5,
      bonus: 50,
      bonus_type: "points",
    });
  });
});
