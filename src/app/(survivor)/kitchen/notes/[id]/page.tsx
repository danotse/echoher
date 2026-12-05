import { StoryScreen } from "./StoryScreen";

export default async function Page({ params }: PageProps<"/kitchen/notes/[id]">) {
  const { id } = await params;
  return <StoryScreen key={id} id={id} />;
}
