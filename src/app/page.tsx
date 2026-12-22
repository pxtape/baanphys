import type { Metadata } from "next";
import { PublicFeed } from "@/components/classroom/PublicFeed";

export const metadata: Metadata = {
  title: "ฟีดบ้านฟิสิกส์ | BAANPHYS",
  description: "ข่าวสาร โจทย์ฟิสิกส์ และพื้นที่พูดคุยของบ้านฟิสิกส์",
};

export default function Home() {
  return <PublicFeed />;
}
