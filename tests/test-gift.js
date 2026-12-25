// A gift for tests: it counts its pictures.
export default function gift(kit) {
  const own = { kit, pictures: 0 };
  kit.given?.push(own);
  return { update() { own.pictures++; } };
}
