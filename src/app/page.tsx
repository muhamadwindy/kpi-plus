import { redirect } from "next/navigation";

// Landing page menyusul di tahap 12.
export default function Home() {
  redirect("/login");
}
