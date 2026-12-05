import { notFound } from "next/navigation";
import { getLesson, listLessons } from "@/content";
import { LessonPlayer } from "./LessonPlayer";

export function generateStaticParams() {
  return listLessons("en").map(({ id }) => ({ id }));
}

// TODO(design): HTML export is absent. The checked-in Lesson PNG is the reference.
export default async function Page({ params }: PageProps<"/kitchen/basics/[id]">) {
  const { id } = await params;
  if (!getLesson(id)) notFound();
  return <LessonPlayer key={id} id={id} />;
}
