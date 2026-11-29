export default function Avatar({ user, image, name, size = 'sm' }) {
  const src = image ?? user?.image;
  const label = name ?? user?.name;
  return (
    <div className={`avatar avatar--${size}`}>
      {src ? <img src={src} alt="avatar" /> : label?.[0]?.toUpperCase() || 'T'}
    </div>
  );
}