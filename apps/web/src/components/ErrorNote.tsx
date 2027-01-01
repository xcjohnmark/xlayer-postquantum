/** Something went wrong, and what to do about it. Read aloud at once. */
export function ErrorNote({ text }: { text: string }) {
  return (
    <div className="banner banner-danger" role="alert">
      <span>{text}</span>
    </div>
  );
}
