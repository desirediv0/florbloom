// Icon and colour for a category, chosen by a word in its name
import { Cake, Flower2, Gem, Gift, Heart, Leaf, PartyPopper } from "lucide-react";

const ICONS = [
  { keys: ["flower", "bouquet", "rose", "lily"], Icon: Flower2, color: "#9770CF" },
  { keys: ["cake"], Icon: Cake, color: "#C2577B" },
  { keys: ["plant"], Icon: Leaf, color: "#5B8A63" },
  { keys: ["luxe"], Icon: Gem, color: "#6B46A8" },
  { keys: ["occasion", "birthday", "decor"], Icon: PartyPopper, color: "#C2577B" },
  { keys: ["love", "anniversary", "gifts-for"], Icon: Heart, color: "#C2577B" },
];

export function getCategoryIcon(name = "", slug = "") {
  const text = `${name} ${slug}`.toLowerCase();
  return ICONS.find(({ keys }) => keys.some((key) => text.includes(key))) || { Icon: Gift, color: "#9770CF" };
}
