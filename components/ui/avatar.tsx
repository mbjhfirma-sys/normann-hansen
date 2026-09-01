interface AvatarProps {
  name: string;
  imageUrl?: string | null;
  size?: number;
}

export function Avatar({ name, imageUrl, size = 40 }: AvatarProps) {
  const initials = name
    .split(" ")
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  if (imageUrl) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={imageUrl} alt={name} className="rounded-full object-cover" style={{ width: size, height: size }} />;
  }

  return (
    <div
      className="rounded-full bg-primary-container text-on-primary-container flex items-center justify-center font-label-md font-semibold"
      style={{ width: size, height: size }}
    >
      {initials}
    </div>
  );
}
