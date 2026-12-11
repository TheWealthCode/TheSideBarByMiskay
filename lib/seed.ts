// Initial data, transcribed from "The SideBar Menu" PDF supplied by the owner.
// Prices in the PDF are written like "22", "18.5", "230". They are read as thousands of naira
// (₦22,000 / ₦18,500 / ₦230,000) — the same scale as the PDF's own "N25,000" and "N44,500" package prices.
// The owner can correct any price in the editor portal (/admin → Menu).
import { slugify } from "./format";
import type { Category, Ingredient, OptionGroup, PackageDeal, Product, ProductIngredient, Settings, Variant } from "./types";

const k = (n: number) => Math.round(n * 1000);

// ───────────── Ingredients ─────────────
const ING: [string, string, string?][] = [
  ["bacon", "Bacon"],
  ["turkey-bacon", "Crispy turkey bacon"],
  ["sausage-chicken", "Chicken sausage"],
  ["sausage-cumberland", "Cumberland sausage"],
  ["sausage-patty", "Sausage patty"],
  ["eggs", "Eggs"],
  ["mushrooms", "Mushrooms"],
  ["baked-beans", "Baked beans"],
  ["honey-beans", "Honey beans"],
  ["tomatoes", "Tomatoes"],
  ["toast", "Toast / bread"],
  ["potatoes", "Potatoes"],
  ["fries", "French fries"],
  ["plantain", "Plantain"],
  ["pancake-batter", "Pancakes"],
  ["waffle", "Waffles"],
  ["brioche", "Brioche"],
  ["nutella", "Nutella"],
  ["biscoff", "Biscoff"],
  ["banana", "Banana"],
  ["berries", "Berries"],
  ["maple-syrup", "Maple syrup"],
  ["aganyin-sauce", "Aganyin sauce"],
  ["cheddar", "Cheddar cheese"],
  ["mozzarella", "Mozzarella"],
  ["parmesan", "Parmesan"],
  ["feta", "Feta"],
  ["lettuce", "Lettuce"],
  ["cucumber", "Cucumber"],
  ["onions", "Onions"],
  ["avocado", "Avocado"],
  ["olives", "Olives"],
  ["croutons", "Croutons"],
  ["sweetcorn", "Charred sweetcorn"],
  ["grapes", "Grapes"],
  ["sean-sauce", "Sean Sauce"],
  ["chicken-breast", "Chicken breast"],
  ["fried-chicken", "Crispy fried chicken"],
  ["smoked-chicken", "Smoked chicken"],
  ["beef-patty", "Beef patty"],
  ["beef-strips", "Beef strips"],
  ["short-rib", "Short rib"],
  ["prawns", "Prawns"],
  ["white-fish", "White fish"],
  ["salmon", "Salmon"],
  ["lamb-chops", "Lamb chops"],
  ["oxtail", "Oxtail"],
  ["ribeye", "Ribeye steak"],
  ["whole-chicken", "Roast chicken"],
  ["penne", "Penne pasta"],
  ["spaghetti", "Spaghetti"],
  ["pesto", "Pesto"],
  ["garlic-bread", "Garlic bread"],
  ["rice-jollof", "Jollof rice"],
  ["rice-herbed", "Herbed rice"],
  ["rice-fried", "Fried rice"],
  ["rice-basmati", "Basmati rice & peas"],
  ["mash", "Creamy mashed potatoes"],
  ["green-veg", "Green vegetables"],
  ["pizza-dough", "Pizza dough"],
  ["tortilla", "Tortilla wraps"],
  ["strawberries", "Strawberries"],
  ["ice-cream", "Ice cream"],
  ["coleslaw", "Creamy coleslaw"],
  ["coffee-beans", "Coffee beans"],
  ["milk", "Milk"],
  ["tea", "Tea"],
  ["oreo", "Oreo"],
  ["tigernut", "Tiger nuts"],
  ["dates", "Dates"],
  ["fresh-fruit", "Fresh fruit (juices & smoothies)"],
  ["mint", "Mint leaves"],
  ["limes", "Limes"],
  ["rum", "Rum"],
  ["gin", "Gin"],
  ["vodka", "Vodka"],
  ["tequila", "Tequila"],
  ["whisky", "Whisky"],
  ["prosecco", "Prosecco"],
];

export const SEED_INGREDIENTS: Ingredient[] = ING.map(([id, name, description]) => ({
  id,
  name,
  description,
  unit: "portion",
  trackQty: false,
}));
const ING_IDS = new Set(SEED_INGREDIENTS.map((i) => i.id));

// ───────────── Categories ─────────────
const CAT: [string, string, "food" | "drinks" | "bar", string?][] = [
  ["breakfast", "Breakfast & Brunch", "food", "Breakfast is served all day."],
  ["breakfast-extras", "Breakfast Extras", "food", "Add a little more to your plate."],
  ["starters", "Starters", "food"],
  ["salads", "Salads", "food"],
  ["mains", "Main Dishes", "food", "Burgers, wraps, pizza and pasta."],
  ["grills", "Grills & Signature Mains", "food"],
  ["sides", "Sides", "food"],
  ["desserts", "Desserts", "food"],
  ["hot-drinks", "Hot Drinks", "drinks"],
  ["cold-drinks", "Cold Drinks", "drinks"],
  ["juice-smoothies", "Juice Smoothies", "drinks"],
  ["green-smoothies", "Green Smoothies", "drinks"],
  ["milkshakes", "Milkshakes", "drinks"],
  ["cocktails", "Cocktails", "drinks", "18+ only. We may ask for ID on delivery or pickup."],
  ["signature-cocktails", "Signature Cocktails", "drinks", "18+ only. We may ask for ID on delivery or pickup."],
  ["whisky", "Whiskey", "bar", "18+ only."],
  ["cognac", "Cognac", "bar", "18+ only."],
  ["tequila", "Tequila", "bar", "18+ only. Prices shown as bottle | shot where both are listed."],
  ["gin-vodka-rum", "Gin, Vodka & Rum", "bar", "18+ only."],
  ["red-wine", "Red Wine", "bar", "18+ only. Prices shown as bottle | glass where both are listed."],
  ["white-wine", "White Wine", "bar", "18+ only."],
  ["champagne", "Champagne & Sparkling", "bar", "18+ only."],
];

export const SEED_CATEGORIES: Category[] = CAT.map(([id, name, group, description], i) => ({
  id,
  name,
  slug: id,
  group,
  description,
  sortOrder: i,
  visible: true,
}));

// ───────────── Helpers for product definitions ─────────────
type ChoiceDef = [name: string, deltaK?: number, ingredientId?: string];
const grp = (id: string, name: string, required: boolean, max: number, choices: ChoiceDef[]): OptionGroup => ({
  id,
  name,
  required,
  max,
  choices: choices.map((c) => ({ id: slugify(c[0]), name: c[0], priceDelta: k(c[1] ?? 0), ingredientId: c[2] })),
});
const vr = (name: string, priceK: number, ingredientId?: string): Variant => ({ id: slugify(name), name, price: k(priceK), ingredientId });

interface PDef {
  id?: string;
  variants?: Variant[];
  groups?: OptionGroup[];
  /** "bacon*" = essential (cannot be removed), plain = removable extra */
  ings?: string[];
  tags?: string[];
  tracked?: boolean;
  orderable?: boolean;
  alcohol?: boolean;
}

const products: Product[] = [];
const counters: Record<string, number> = {};
function P(categoryId: string, name: string, priceK: number, description: string, d: PDef = {}) {
  counters[categoryId] = (counters[categoryId] ?? 0) + 1;
  const ings: ProductIngredient[] = (d.ings ?? []).map((s) => {
    const essential = s.endsWith("*");
    return { ingredientId: essential ? s.slice(0, -1) : s, essential, removable: !essential };
  });
  const id = d.id ?? slugify(name);
  const variants = d.variants;
  products.push({
    id,
    categoryId,
    name,
    slug: id,
    description,
    price: variants?.length ? Math.min(...variants.map((v) => v.price)) : k(priceK),
    variants,
    optionGroups: d.groups,
    ingredients: ings.length ? ings : undefined,
    trackStock: d.tracked,
    tags: d.tags,
    visible: true,
    orderable: d.orderable ?? true,
    sortOrder: counters[categoryId],
    ageRestricted: d.alcohol || undefined,
  });
}

const EGG = (name = "Egg style") => grp("egg-style", name, true, 1, [["Fried"], ["Scrambled"], ["Sunny side up"]]);
const SYRUP_VARIANTS = [vr("Plain", 20), vr("Nutella", 22, "nutella"), vr("Biscoff", 22, "biscoff")];

// ───────────── Breakfast & Brunch ─────────────
P("breakfast", "Traditional English Breakfast", 22, "2 bacon, 2 chicken or Cumberland sausage, mushrooms, baked beans, grilled tomatoes, toast and your choice of egg.", {
  groups: [grp("sausage", "Sausage", true, 1, [["Chicken sausage", 0, "sausage-chicken"], ["Cumberland sausage", 0, "sausage-cumberland"]]), EGG()],
  ings: ["bacon*", "eggs*", "mushrooms", "baked-beans", "tomatoes", "toast"],
  tags: ["breakfast"],
});
P("breakfast", "All American Breakfast", 23, "2 pancakes, 2 bacon, 2 sausages, crispy homestyle potatoes, your choice of egg and maple syrup.", {
  groups: [EGG()],
  ings: ["pancake-batter*", "bacon*", "eggs*", "potatoes", "maple-syrup"],
  tags: ["breakfast"],
});
P("breakfast", "Pancake Stacks", 20, "4 fluffy pancakes stacked high, served warm and golden with torched banana and berries.", {
  variants: SYRUP_VARIANTS,
  ings: ["pancake-batter*", "banana", "berries"],
  tags: ["breakfast", "sweet"],
});
P("breakfast", "French Toast", 20, "Golden brioche slices, lightly sweet and pan-fried. Served with maple syrup, torched banana and berries.", {
  variants: SYRUP_VARIANTS,
  ings: ["brioche*", "banana", "berries", "maple-syrup"],
  tags: ["breakfast", "sweet"],
});
P("breakfast", "TSB Breakfast Burger", 22, "Sausage patty, crispy bacon, egg stack and cheese, served with sautéed potatoes or French fries and a choice of tea or coffee.", {
  groups: [
    grp("side", "Served with", true, 1, [["Sautéed potatoes", 0, "potatoes"], ["French fries", 0, "fries"]]),
    grp("drink", "Tea or coffee", true, 1, [["Tea", 0, "tea"], ["Coffee", 0, "coffee-beans"]]),
  ],
  ings: ["sausage-patty*", "bacon", "eggs", "cheddar"],
  tags: ["breakfast", "burger"],
});
P("breakfast", "TSB Nigerian Benedict", 20, "Our twist on a classic: 2 poached or fried eggs served over honey beans and plantain, finished with a rich and spicy Aganyin sauce.", {
  groups: [grp("egg-style", "Eggs", true, 1, [["Poached"], ["Fried"]])],
  ings: ["eggs*", "honey-beans", "plantain", "aganyin-sauce"],
  tags: ["breakfast"],
});
P("breakfast", "Pancakes & Chicken", 22, "Freshly homemade fluffy pancakes topped with boneless crispy chicken, served with maple syrup and butter.", {
  ings: ["pancake-batter*", "fried-chicken*", "maple-syrup"],
  tags: ["breakfast"],
});
P("breakfast", "Waffles & Chicken", 22, "Buttermilk waffle, crispy fried chicken, served with whipped cream, butter and maple syrup.", {
  ings: ["waffle*", "fried-chicken*", "maple-syrup"],
  tags: ["breakfast"],
});

// ───────────── Breakfast extras ─────────────
P("breakfast-extras", "Extra Eggs", 5, "Eggs, your way.", { id: "extra-eggs", ings: ["eggs*"] });
P("breakfast-extras", "Extra Sausages", 7, "Chicken or Cumberland.", { id: "extra-sausages", ings: ["sausage-chicken*"] });
P("breakfast-extras", "Extra Bacon", 7, "Crispy bacon.", { id: "extra-bacon", ings: ["bacon*"] });
P("breakfast-extras", "Extra Toast", 5, "Toasted bread.", { id: "extra-toast", ings: ["toast*"] });
P("breakfast-extras", "Extra Pancakes", 7, "A side of pancakes.", { id: "extra-pancakes", ings: ["pancake-batter*"] });
P("breakfast-extras", "Extra Waffles", 7, "A side of waffles.", { id: "extra-waffles", ings: ["waffle*"] });

// ───────────── Starters ─────────────
P("starters", "Spring Rolls", 10, "Jumbo crispy golden rolls served with our signature Sean Sauce.", {
  variants: [vr("Vegetable", 10), vr("Chicken", 12, "chicken-breast"), vr("Shrimp", 15, "prawns")],
  ings: ["sean-sauce"],
});
P("starters", "Prawn Peri Peri", 17, "Two chargrilled prawns on a peri peri, spicy rodo-jam-inspired cream sauce with sautéed onions and garlic bread.", {
  ings: ["prawns*", "onions", "garlic-bread"],
});
P("starters", "Tacos", 19, "Tender braised beef or spicy jerk chicken, served in a soft tortilla wrap.", {
  groups: [grp("filling", "Filling", true, 1, [["Braised beef", 0, "beef-strips"], ["Spicy jerk chicken", 0, "chicken-breast"]])],
  ings: ["tortilla*"],
});
P("starters", "Rock Shrimp Tacos", 21, "Sautéed prawns with pineapple slaw in a soft tortilla.", { ings: ["prawns*", "tortilla*"] });
P("starters", "Mozzarella Sticks", 15, "Deep-fried mozzarella sticks served with a spicy rodo jam.", { ings: ["mozzarella*"] });
P("starters", "Short Rib Croquettes", 15, "Slow-cooked shredded beef ribs coated in panko, served with spicy honey mayo.", { ings: ["short-rib*"] });
P("starters", "Chicken Wings", 15, "Choose your flavour.", {
  groups: [grp("flavour", "Flavour", true, 1, [["Crispy"], ["Spicy"], ["Honey garlic"], ["BBQ"]])],
  ings: ["fried-chicken*"],
});

// ───────────── Salads ─────────────
const SALAD_ADDONS = grp("add-ons", "Add protein", false, 2, [["Grilled chicken", 10, "chicken-breast"], ["Grilled prawns", 15, "prawns"]]);
P("salads", "Caesar's Salad", 20, "Crispy iceberg and chopped romaine lettuce, homemade garlic croutons, olives and cherry tomatoes topped with shaved parmesan and Caesar dressing.", {
  id: "caesars-salad",
  groups: [SALAD_ADDONS],
  ings: ["lettuce*", "croutons", "olives", "tomatoes", "parmesan"],
});
P("salads", "Summer Salad", 22, "Crisp lettuce, avocado, cherry tomatoes, grapes, charred corn, sliced red onions and vinaigrette.", {
  groups: [SALAD_ADDONS],
  ings: ["lettuce*", "avocado", "tomatoes", "grapes", "sweetcorn", "onions"],
});
P("salads", "TSB Loaded Salad", 29, "Smoked chicken, crispy turkey bacon, plantain chunks, greens and charred sweetcorn, loaded into the ultimate salad bowl and dressed with a creamy yoghurt-based paprika dressing.", {
  groups: [grp("add-ons", "Add protein", false, 1, [["Grilled prawns", 15, "prawns"]])],
  ings: ["smoked-chicken*", "turkey-bacon", "plantain", "sweetcorn", "lettuce"],
});

// ───────────── Mains ─────────────
P("mains", "TSB Club Sandwich", 19.5, "Shredded chicken breast, bacon strips, cucumber and cheddar layered with fresh iceberg lettuce, topped with our signature Sean Sauce. Served with French fries.", {
  ings: ["chicken-breast*", "bacon", "cucumber", "cheddar", "lettuce", "sean-sauce"],
});
P("mains", "Suya Beef Melt", 17.5, "Beef strips marinated in suya spice, caramelised onions and mozzarella on perfectly toasted bread. Served with French fries.", {
  ings: ["beef-strips*", "onions", "mozzarella"],
});
P("mains", "Prawn Pesto Melt", 20.5, "Grilled prawns, caramelised onions, feta and mozzarella, basil tomatoes and pesto mixed with our signature Sean Sauce. Served with French fries.", {
  ings: ["prawns*", "onions", "feta", "mozzarella", "tomatoes", "pesto"],
});
P("mains", "Grilled Beef/Chicken Wrap", 18.5, "Sliced chicken breast or beef strips infused with tomato salsa and mushrooms, wrapped in a soft tortilla. Served with French fries.", {
  id: "grilled-wrap",
  groups: [grp("protein", "Protein", true, 1, [["Beef", 0, "beef-strips"], ["Chicken", 0, "chicken-breast"]])],
  ings: ["tortilla*", "mushrooms", "tomatoes"],
});
P("mains", "Crispy Chicken Burger", 19.5, "Crispy fried chicken breast, lettuce and tomatoes with melted cheddar, topped with our signature Sean Sauce. Served with French fries.", {
  ings: ["fried-chicken*", "lettuce", "tomatoes", "cheddar", "sean-sauce"],
  tags: ["burger"],
});
P("mains", "Short Rib Messy Burger", 0, "Slow-cooked beef short ribs, tender and shredded in a rich, savoury glaze, topped with creamy coleslaw and melted cheese in a pillowy brioche-style bun. Served with French fries on the side.", {
  ings: ["short-rib*", "brioche*", "fries*", "coleslaw", "cheddar"],
  tags: ["burger", "new"],
  // No price was supplied yet: shown on the menu but not orderable until the owner sets a price and switches ordering on (Editor -> Menu).
  orderable: false,
});
P("mains", "Beef Burger", 18.5, "Freshly ground beef patty, lettuce, tomatoes and melted cheddar topped with our signature Sean Sauce. Served with French fries.", {
  ings: ["beef-patty*", "lettuce", "tomatoes", "cheddar", "sean-sauce"],
  tags: ["burger"],
});
P("mains", "Signature Pizza", 20, "Hand-tossed with our house tomato base and finished with melted cheese, oven-baked to perfection.", {
  variants: [vr("Classic", 20), vr("Chicken", 22, "chicken-breast"), vr("Seafood", 25.5, "prawns")],
  ings: ["pizza-dough*", "mozzarella"],
});
P("mains", "Spaghetti Bolognese", 24.5, "Spaghetti tossed in our marinated homemade spicy bolognese sauce, topped with parmesan and served with our housemade garlic bread.", {
  ings: ["spaghetti*", "parmesan", "garlic-bread"],
});
P("mains", "Jerk Seafood Pasta", 30.5, "Penne pasta with prawns and white fish cooked in a creamy jerk sauce. Served with our housemade garlic bread.", {
  variants: [vr("Seafood", 30.5, "prawns"), vr("Chicken", 27.5, "chicken-breast")],
  ings: ["penne*", "garlic-bread"],
});
P("mains", "Chicken Pesto Pasta", 24.5, "Chargrilled chicken breast, fresh mushrooms and wild thyme with penne pasta tossed in a creamy pesto sauce. Served with our housemade garlic bread.", {
  ings: ["penne*", "chicken-breast*", "mushrooms", "pesto", "garlic-bread"],
});
P("mains", "Seafood Arrabbiata Pasta", 30.5, "Penne pasta with prawns and white fish cooked in a tomato-based sauce. Served with our housemade garlic bread.", {
  variants: [vr("Seafood", 30.5, "prawns"), vr("Chicken", 27.5, "chicken-breast")],
  ings: ["penne*", "garlic-bread"],
});

// ───────────── Grills & signature mains ─────────────
const GRILL_SIDE = (choices: ChoiceDef[]) => grp("side", "Side", true, 1, choices);
P("grills", "Lamb Chops", 48.5, "Marinated lamb chops served with your choice of creamy mashed potatoes, rice or fries.", {
  groups: [GRILL_SIDE([["Creamy mashed potatoes", 0, "mash"], ["Rice (herbed)", 0, "rice-herbed"], ["Rice (jollof)", 0, "rice-jollof"], ["Rice (fried)", 0, "rice-fried"], ["French fries", 0, "fries"]])],
  ings: ["lamb-chops*"],
});
P("grills", "Oxtail Bowl", 40.5, "Tender, slow-cooked oxtail in rich, deep flavours. Served with basmati rice and peas.", { ings: ["oxtail*", "rice-basmati*"] });
P("grills", "Steak & Eggs", 42.5, "350g local ribeye, pan-seared and served with a fried egg. Choose French fries or rice.", {
  groups: [GRILL_SIDE([["French fries", 0, "fries"], ["Rice (herbed)", 0, "rice-herbed"], ["Rice (jollof)", 0, "rice-jollof"], ["Rice (fried)", 0, "rice-fried"]])],
  ings: ["ribeye*", "eggs*"],
});
P("grills", "TSB Roast Chicken", 32.5, "Half roasted chicken with our spicy homemade gravy. Served with French fries or rice.", {
  groups: [GRILL_SIDE([["French fries", 0, "fries"], ["Rice (jollof)", 0, "rice-jollof"], ["Rice (herbed)", 0, "rice-herbed"], ["Rice (fried)", 0, "rice-fried"]])],
  ings: ["whole-chicken*"],
});
P("grills", "Honey Salmon", 48.5, "Pan-seared honey salmon and sautéed green beans. Served with creamy mash, green vegetables or rice.", {
  groups: [GRILL_SIDE([["Creamy mashed potatoes", 0, "mash"], ["Green vegetables", 0, "green-veg"], ["Rice (herbed)", 0, "rice-herbed"], ["Rice (jollof)", 0, "rice-jollof"], ["Rice (fried)", 0, "rice-fried"]])],
  ings: ["salmon*"],
});
P("grills", "Chargrilled Prawns", 44.5, "Chargrilled tiger prawns marinated in fresh herbs. Served with sautéed potatoes, French fries or rice.", {
  groups: [GRILL_SIDE([["Sautéed potatoes", 0, "potatoes"], ["French fries", 0, "fries"], ["Rice (herbed)", 0, "rice-herbed"], ["Rice (jollof)", 0, "rice-jollof"], ["Rice (fried)", 0, "rice-fried"]])],
  ings: ["prawns*"],
});

// ───────────── Sides & desserts ─────────────
P("sides", "Garlic Bread", 5, "Housemade garlic bread.", { ings: ["garlic-bread*"] });
P("sides", "French Fries", 5, "Crispy fries.", { ings: ["fries*"] });
P("sides", "Rice", 5, "Herbed, jollof or fried.", {
  groups: [grp("rice-type", "Rice", true, 1, [["Herbed", 0, "rice-herbed"], ["Jollof", 0, "rice-jollof"], ["Fried", 0, "rice-fried"]])],
});
P("sides", "Fried Plantain", 5, "Golden fried plantain.", { ings: ["plantain*"] });
P("sides", "Sautéed Potatoes", 5, "Pan-sautéed potatoes.", { id: "sauteed-potatoes", ings: ["potatoes*"] });
P("desserts", "Apple Crumble", 15, "Warm apple crumble.", { tracked: false });
P("desserts", "Strawberry Cheesecake", 15, "Baked strawberry cheesecake.", { ings: ["strawberries"] });

// ───────────── Hot drinks ─────────────
P("hot-drinks", "Café Latte", 6, "Espresso with steamed milk.", { id: "cafe-latte", ings: ["coffee-beans*", "milk"] });
P("hot-drinks", "Chai Latte", 9, "Spiced chai with steamed milk.", { ings: ["milk"] });
P("hot-drinks", "Cappuccino", 7, "Espresso, steamed milk and foam.", { ings: ["coffee-beans*", "milk"] });
P("hot-drinks", "Espresso", 5, "A single shot.", { ings: ["coffee-beans*"] });
P("hot-drinks", "Double Espresso", 7, "A double shot.", { ings: ["coffee-beans*"] });
P("hot-drinks", "Caramel Macchiato", 8, "Espresso, milk and caramel.", { ings: ["coffee-beans*", "milk"] });
P("hot-drinks", "Mocha Coffee", 8, "Espresso, chocolate and milk.", { ings: ["coffee-beans*", "milk"] });
P("hot-drinks", "Caramel Frappuccino", 11, "Blended iced coffee with caramel.", { ings: ["coffee-beans*", "milk"] });
P("hot-drinks", "Vanilla Frappuccino", 11, "Blended iced coffee with vanilla.", { ings: ["coffee-beans*", "milk"] });
P("hot-drinks", "Chocolate Frappuccino", 11, "Blended iced coffee with chocolate.", { ings: ["coffee-beans*", "milk"] });
P("hot-drinks", "Hot Chocolate", 6, "Rich hot chocolate.", { ings: ["milk"] });
P("hot-drinks", "Tea", 5, "A pot of tea.", { ings: ["tea*"] });

// ───────────── Cold drinks ─────────────
P("cold-drinks", "Iced Coffee", 6, "Chilled coffee over ice.", { ings: ["coffee-beans*"] });
P("cold-drinks", "Iced Tea", 6, "Choose your flavour.", {
  groups: [grp("flavour", "Flavour", true, 1, [["Peach"], ["Lemon"], ["Kiwi"], ["Vanilla"], ["Caramel"]])],
  ings: ["tea*"],
});
P("cold-drinks", "The Side Bar Tropical Iced Tea", 15, "Our house tropical iced tea.", { id: "tropical-iced-tea", ings: ["tea*"] });
P("cold-drinks", "Freshly Squeezed Juice", 8, "Pressed to order.", {
  groups: [grp("fruit", "Fruit", true, 1, [["Apple"], ["Pineapple"], ["Orange"], ["Watermelon"]])],
  ings: ["fresh-fruit*"],
});
P("cold-drinks", "Concentrated Juice", 4, "Chilled juice.", {
  groups: [grp("fruit", "Flavour", true, 1, [["Orange"], ["Apple"], ["Pineapple"], ["Cranberry"]])],
});
P("cold-drinks", "Water", 2, "Bottled water.", {});
P("cold-drinks", "Red Bull", 4, "Energy drink.", {});
P("cold-drinks", "Chapman", 8, "Nigeria's favourite.", {});
P("cold-drinks", "Soft Drinks", 2, "Chilled soft drink.", {
  groups: [grp("drink", "Choose one", true, 1, [["Sprite"], ["Coca-Cola"], ["Fanta"], ["Schweppes Tonic"], ["Bitter Lemon"]])],
});

// ───────────── Juice smoothies (12) ─────────────
const JS = (name: string, desc: string) => P("juice-smoothies", name, 12, desc, { ings: ["fresh-fruit*"] });
JS("Lady Boy", "Mango, ginger, apple and syrup.");
JS("I Love You", "Peach, ginger, mango, orange and whipped cream.");
JS("Virgin Colada", "Pineapple, coconut milk and coconut cream.");
JS("Heartthrob", "Orange juice, passion fruit, tiger nut and dates.");
JS("Body Slam", "Strawberry, banana, orange, apple and syrup.");
JS("Sweet Mistress", "Pineapple, orange, strawberry and grenadine.");
JS("Summer Slider", "Kiwi, passion fruit, scent leaf and pineapple.");
JS("Maiden Secret", "Mango, banana, popcorn syrup and milk.");
P("juice-smoothies", "Mixologist's Special Smoothie", 12, "The bartender's pick of the day. Ask us what's in it.", { id: "mixologists-smoothie" });

// ───────────── Green smoothies (12.5) ─────────────
P("green-smoothies", "Treasure Island", 12.5, "Avocado, tiger nuts, dates, kiwi, banana, hibiscus juice and ginger.", { ings: ["avocado*"] });
P("green-smoothies", "Passion Booster", 12.5, "Tiger nuts, mint leaves, pineapple, dates, cherry and peach.", { ings: ["tigernut*"] });
P("green-smoothies", "Side Attraction", 12.5, "Avocado, kiwi, scent leaves, orange juice and honey.", { ings: ["avocado*"] });
P("green-smoothies", "Cruise Control", 12.5, "Avocado, mango, ginger and passion fruit.", { ings: ["avocado*"] });
P("green-smoothies", "Mixologist's Special Green Smoothie", 13, "The bartender's green pick. Ask us what's in it.", { id: "mixologists-green" });

// ───────────── Milkshakes (15) ─────────────
P("milkshakes", "Milkshake", 15, "Thick, creamy and made to order. Choose your flavour.", {
  groups: [
    grp("flavour", "Flavour", true, 1, [
      ["Strawberry", 0, "strawberries"],
      ["Oreo", 0, "oreo"],
      ["Banana", 0, "banana"],
      ["Biscoff", 0, "biscoff"],
      ["Coconut Cream"],
      ["Fall Banana Nut Crunch", 0, "banana"],
    ]),
  ],
  ings: ["milk*", "ice-cream*"],
});

// ───────────── Cocktails (15) ─────────────
const CK = (name: string, desc: string, d: PDef = {}) => P("cocktails", name, 15, desc, { alcohol: true, ...d });
CK("Mojito", "Rum, mint leaf, lime wedges, brown sugar and soda water.", { ings: ["rum*", "mint", "limes"] });
CK("Margarita", "Tequila, triple sec and lime juice.", { ings: ["tequila*", "limes"] });
CK("Gin Basil", "Bombay gin, fresh basil leaves, lime wedges, sugar syrup and tonic water.", { ings: ["gin*", "limes"] });
CK("Daiquiri", "Choose strawberry, passion fruit or peach.", {
  groups: [grp("flavour", "Flavour", true, 1, [["Strawberry"], ["Passion fruit"], ["Peach"]])],
  ings: ["rum*"],
});
CK("Mai Tai", "White rum, gold rum, dark rum, apricot, almond syrup and pineapple juice.", { ings: ["rum*"] });
CK("Mimosa Martini", "Martini prosecco, passion fruit and orange juice.", { id: "mimosa-martini", ings: ["prosecco*"] });
CK("Bellini Martini", "Martini prosecco and peach syrup.", { id: "bellini-martini", ings: ["prosecco*"] });
CK("Pornstar Martini", "Vodka, passion fruit purée and citrus juice with a shot of prosecco.", { id: "pornstar-martini", ings: ["vodka*", "prosecco"] });
P("cocktails", "Whiskey Sour", 18, "A classic whiskey sour.", { alcohol: true, ings: ["whisky*"] });
P("cocktails", "Mixologist's Special Cocktail", 18, "The bartender's cocktail of the day. Ask us what's in it.", { id: "mixologists-cocktail", alcohol: true });

// ───────────── Signature cocktails (17) ─────────────
const SC = (name: string, desc: string, ings: string[]) => P("signature-cocktails", name, 17, desc, { alcohol: true, ings });
SC("Green House", "Bombay gin, curry leaves, scent leaves, lemon juice, simple syrup and lemonade.", ["gin*"]);
SC("Omoge", "Bacardi white, Bacardi gold, Bacardi spiced, cream, almond syrup and cinnamon syrup.", ["rum*"]);
SC("Pignac Punch", "D'ussé VSOP, fresh pineapple, lemon juice and hot & spicy syrup.", []);
SC("Milestone", "Bombay gin, black pepper, cinnamon syrup, lemon juice and lemonade.", ["gin*"]);
SC("Big Ben", "Pink berry gin, cucumbers, honey syrup and lemon juice.", ["gin*"]);
SC("Sean's Bar", "Whisky, pineapple juice, lemon juice and kiwi syrup.", ["whisky*"]);
SC("Long Island Ice Tea", "Vodka, gin, Bacardi rum, tequila, triple sec, lime juice and coke.", ["vodka*", "gin*", "rum*", "tequila*"]);

// ───────────── Bar: bottles & spirits (prices as printed × 1,000) ─────────────
const B = (cat: string, name: string, priceK: number, id?: string) => P(cat, name, priceK, "Bottle.", { id: id ?? slugify(name), alcohol: true });
const BS = (cat: string, name: string, bottleK: number, smallK: number, small: string, id?: string) =>
  P(cat, name, bottleK, `Bottle or ${small.toLowerCase()}.`, { id: id ?? slugify(name), alcohol: true, variants: [vr("Bottle", bottleK), vr(small, smallK)] });

B("whisky", "Glenfiddich 15 Years", 230);
B("whisky", "Glenfiddich 18 Years", 260);
B("whisky", "Jameson Green", 70);
B("whisky", "Jameson Black Barrel", 100);
B("whisky", "Grant's Whiskey", 50);
B("cognac", "Martell Blue Swift", 150);
B("cognac", "Martell VS", 100);
B("cognac", "Hennessy VSOP", 170);
B("tequila", "Don Julio 1942", 850);
B("tequila", "Casamigos Reposado", 300);
BS("tequila", "Olmeca Blanco", 70, 7, "Shot");
BS("tequila", "Sierra Blanco", 55, 7, "Shot");
B("gin-vodka-rum", "Hendrick's Gin", 100);
B("gin-vodka-rum", "Bombay Sapphire", 85);
B("gin-vodka-rum", "Absolut Vodka", 50);
B("gin-vodka-rum", "Stoli Vodka", 40);
B("gin-vodka-rum", "Bacardi Spice", 40);
B("gin-vodka-rum", "Bacardi Blanco", 40);
B("gin-vodka-rum", "Bacardi Gold", 40);
B("red-wine", "Art de Vivre (Red)", 45, "art-de-vivre-red");
B("red-wine", "Thomas Barton Médoc", 80);
B("red-wine", "Terrazas Malbec", 90);
BS("red-wine", "Sweet House Wine (Red)", 30, 10, "Glass", "sweet-house-red");
BS("red-wine", "Cabernet Sauvignon House Wine", 30, 10, "Glass", "cab-sauv-house");
B("white-wine", "Art de Vivre (White)", 45, "art-de-vivre-white");
B("white-wine", "Nederburg Sauvignon Blanc", 45);
BS("white-wine", "Sweet House Sauvignon Blanc", 30, 10, "Glass", "sweet-house-white");
BS("white-wine", "House Sauvignon Blanc", 30, 10, "Glass", "house-sauv-blanc");
B("champagne", "Moët & Chandon Brut Impérial", 190);
B("champagne", "Moët & Chandon Nectar Rosé", 250);
B("champagne", "Veuve Clicquot Brut", 210);
B("champagne", "Veuve Clicquot Rich", 275);
B("champagne", "Laurent-Perrier Cuvée Demi-Sec", 200);
B("champagne", "Martini Asti", 45);
B("champagne", "Martini Prosecco", 45);

export const SEED_PRODUCTS: Product[] = products;

// ───────────── Packages (dine-in; shown for information, booked on WhatsApp) ─────────────
export const SEED_PACKAGES: PackageDeal[] = [
  {
    id: "unlimited-cocktails",
    name: "Unlimited Cocktails",
    price: 25000,
    priceNote: "Incl. VAT & LCT",
    when: "Tuesday – Thursday, 4pm – 8pm",
    description: "Dine-in. Unlimited choice from our selected cocktails.",
    sections: [{ title: "Included cocktails", items: ["Daiquiri", "Mojito", "Long Island Ice Tea", "Omoge", "Pignac Punch", "Green House"] }],
  },
  {
    id: "sunday-brunch",
    name: "Sunday Brunch",
    price: 44500,
    priceNote: "Per head, incl. VAT & LCT",
    when: "Sunday, 9am – 5pm",
    description: "Dine-in. Choose one starter, one main and one dessert, plus a complimentary cocktail or mocktail.",
    sections: [
      {
        title: "Starters",
        pick: "Choose 1",
        items: ["Chicken / Beef Tacos", "Mozzarella Sticks", "Vegetable / Chicken Spring Rolls", "Short Rib Croquettes", "Chicken Wings (Crispy / Spicy / BBQ / Honey Garlic)"],
      },
      {
        title: "Mains",
        pick: "Choose 1",
        items: [
          "Traditional English Breakfast",
          "All American Breakfast",
          "Pancake Stacks (Plain / Nutella / Biscoff)",
          "French Toast (Plain / Nutella / Biscoff)",
          "TSB Breakfast Burger",
          "TSB Nigerian Benedict",
          "Pancakes / Waffles & Chicken",
          "Steak & Eggs",
          "TSB Loaded Salad",
          "Beef / Crispy Chicken Burger",
          "Grilled Beef / Chicken Wrap",
          "Spaghetti Bolognese",
          "Jerk Seafood / Chicken Pasta",
          "Signature Pizza (Chicken / Seafood)",
          "TSB Roast Chicken",
        ],
      },
      { title: "Dessert", pick: "Choose 1", items: ["Baked Strawberry Cheesecake", "Apple Crumble", "Ice Cream Scoops"] },
    ],
  },
];

// ───────────── Default settings ─────────────
export function defaultSettings(): Settings {
  return {
    business: {
      name: "The Side Bar by Miskay",
      tagline: "Breakfast. Brunch. Dinner.",
      type: "restaurant",
      description:
        "A cosy, plant-filled space beside the Miskay boutique in Lekki Phase 1, serving breakfast, brunch, grilled seafood, signature burgers, pasta and crafted cocktails.",
      phone: "+234 904 614 6129",
      whatsapp: "2349046146129",
      email: "",
      instagram: "thesidebarbymiskay",
      currency: "NGN",
    },
    location: {
      address: "13 Emma Abimbola Cole Street, off Fola Osibo Road, Lekki Phase 1, Lagos",
      lat: null,
      lng: null,
      placeId: "",
      mapsUrl: "",
      description: "Look for the Miskay building — The Side Bar is the glass-fronted space on its side.",
      parkingNote: "",
    },
    hours: {
      // The owner has not supplied opening hours yet. Nothing is claimed publicly and ordering is not blocked
      // until they are entered and "verified" in the editor portal.
      verified: false,
      enforce: false,
      days: [0, 1, 2, 3, 4, 5, 6].map((day) => ({ day, closed: false, open: "09:00", close: "22:00" })),
    },
    fulfilment: {
      delivery: {
        enabled: true,
        fee: 0,
        freeAbove: null,
        minOrder: 0,
        estimate: "Delivery time is confirmed on WhatsApp when we confirm your order.",
        zones: [],
        feeNote: "Delivery fee confirmed on WhatsApp",
      },
      pickup: {
        enabled: true,
        prepMinutes: 30,
        instructions: "Collect from The Side Bar, 13 Emma Abimbola Cole Street (the Miskay building). Tell the team your order number.",
        scheduling: true,
        slotMinutes: 15,
      },
    },
    ordering: {
      accepting: true,
      closedMessage: "We're not taking online orders right now. Message us on WhatsApp and we'll help.",
      requirePaymentBeforeProcessing: true,
      essentialRule: "auto",
      maxQtyPerLine: 20,
    },
    payments: {
      method: "whatsapp",
      instructions:
        "After you place your order, tap the WhatsApp button. Our team will reply with the payment details and confirm once payment is received.",
    },
    content: {
      heroTitle: "Breakfast. Brunch. Dinner.",
      heroSubtitle: "Brunch plates, grilled seafood, signature burgers and crafted cocktails in the heart of Lekki Phase 1.",
      announcement: "",
      about: [
        "The Side Bar by Miskay is a small, plant-filled space beside the Miskay boutique in Lekki Phase 1 — a cosy place for breakfast, brunch, dinner and cocktails.",
        "Our menu is intercontinental: brunch favourites, grilled seafood, signature burgers, pasta, salads, crafted cocktails and a full breakfast menu served all day.",
        "Order online for pickup or delivery, and finish your order on WhatsApp with our team.",
      ],
      faq: [
        { q: "How do I pay?", a: "After you place your order, tap the WhatsApp button. Our team replies with payment details and confirms your order once payment is received." },
        { q: "Do you deliver?", a: "Yes. Choose Delivery at checkout and give us your address. We confirm the delivery fee and timing with you on WhatsApp." },
        { q: "Can I pick up my order?", a: "Yes. Choose Pickup, pick a time, and tell the team your order number when you arrive." },
        { q: "How long does an order take?", a: "Pickup orders are usually ready in about 30 minutes. We'll confirm the time on WhatsApp." },
        { q: "Do you have a Sunday brunch?", a: "Yes — Sunday 9am to 5pm, ₦44,500 per head including a starter, main, dessert and a complimentary cocktail or mocktail. Message us on WhatsApp to book." },
        { q: "Is alcohol delivered?", a: "Alcohol is for customers 18 and over, and we may ask for ID on delivery or pickup." },
        { q: "What if an item isn't available?", a: "The menu updates live. If something runs out you will see it marked unavailable and it can't be added to your cart." },
      ],
    },
    appearance: { accent: "#9fd3b0" },
    packages: SEED_PACKAGES,
  };
}

// Sanity check used by the smoke test: every ingredient reference must exist.
export function validateSeed(): string[] {
  const errs: string[] = [];
  const ids = new Set<string>();
  const cats = new Set(SEED_CATEGORIES.map((c) => c.id));
  for (const p of SEED_PRODUCTS) {
    if (ids.has(p.id)) errs.push(`duplicate product id ${p.id}`);
    ids.add(p.id);
    if (!cats.has(p.categoryId)) errs.push(`${p.id}: unknown category ${p.categoryId}`);
    for (const i of p.ingredients ?? []) if (!ING_IDS.has(i.ingredientId)) errs.push(`${p.id}: unknown ingredient ${i.ingredientId}`);
    for (const g of p.optionGroups ?? []) for (const c of g.choices) if (c.ingredientId && !ING_IDS.has(c.ingredientId)) errs.push(`${p.id}/${g.id}: unknown ingredient ${c.ingredientId}`);
    for (const v of p.variants ?? []) if (v.ingredientId && !ING_IDS.has(v.ingredientId)) errs.push(`${p.id}/${v.id}: unknown ingredient ${v.ingredientId}`);
  }
  return errs;
}
