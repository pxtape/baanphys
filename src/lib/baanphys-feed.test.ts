import { describe, expect, it } from "vitest";
import { feedSourceUrl, validYouTubeId, youtubeIdFromUrl } from "./baanphys-feed";

const id = "AbCd_Ef-123";

describe("feed media links", () => {
  it.each([
    `https://www.youtube.com/watch?v=${id}&t=42`,
    `https://youtu.be/${id}?si=share`,
    `https://m.youtube.com/shorts/${id}`,
    `https://www.youtube.com/live/${id}`,
  ])("extracts IDs from %s", (url) => {
    expect(youtubeIdFromUrl(url)).toBe(id);
  });

  it.each([
    `https://youtube.com.example.org/watch?v=${id}`,
    `https://www.youtube.com@other.example/watch?v=${id}`,
    `http://youtu.be/${id}`,
    `https://www.youtube.com/watch?v=${id}%0a`,
    "https://www.youtube.com/playlist?list=playlist",
  ])("rejects unsupported media URLs %s", (url) => {
    expect(youtubeIdFromUrl(url)).toBeNull();
  });

  it("accepts HTTPS citations and only the supported internal link", () => {
    expect(feedSourceUrl("https://www.posn.or.th/")).toBe("https://www.posn.or.th/");
    expect(feedSourceUrl("/visual-lab")).toBe("/visual-lab");
    expect(feedSourceUrl("//other.example")).toBeNull();
    expect(feedSourceUrl("javascript:alert(1)")).toBeNull();
    expect(validYouTubeId(id + "\n")).toBe(false);
  });
});
