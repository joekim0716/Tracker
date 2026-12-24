import type { FoodChoice } from "./types";

/**
 * Common foods built into the app, so they work offline and need no account.
 * Values are per 100 g and are rounded averages based on USDA FoodData Central
 * (public domain). Real foods vary, so treat these as close, not exact.
 *
 * Row format: name | kcal | protein g | carbs g | fat g | portions | other words people search for
 * Portions: "label:grams" separated by commas.
 */
const TABLE = `
Chicken breast, cooked|165|31|0|3.6|1 breast:172,3 oz:85|grilled chicken,chicken
Chicken thigh, cooked, no skin|209|26|0|10.9|1 thigh:52,3 oz:85|chicken
Fried chicken drumstick, with skin|268|22|8.3|15.8|1 drumstick:75|chicken
Chicken nuggets|296|15.3|15.9|19.8|1 nugget:16,6 nuggets:96|nuggets
Ground beef 85% lean, cooked|250|26|0|15|3 oz:85,1 patty:85|hamburger meat,beef
Ground beef 80% lean, cooked|254|25.8|0|17|3 oz:85,1 patty:85|hamburger meat,beef
Steak, sirloin, cooked|200|29|0|9|3 oz:85,1 steak:225|beef
Pork chop, cooked|210|27|0|11|1 chop:145,3 oz:85|pork
Bacon, cooked|541|37|1.4|42|1 slice:8|
Ham, deli slices|163|16.6|3.8|8.6|1 slice:28|
Turkey breast, deli slices|104|17|4|1.7|1 slice:28|turkey
Hot dog, beef|305|11|4|28|1 hot dog:45|frank,wiener
Salmon, cooked|206|22|0|12|1 fillet:150,3 oz:85|fish
Tuna, canned in water|116|26|0|0.8|1 can:120,3 oz:85|fish
Shrimp, cooked|99|24|0.2|0.3|3 oz:85|
Tilapia, cooked|128|26|0|2.7|1 fillet:87,3 oz:85|fish
Egg, whole|143|12.6|0.7|9.5|1 large:50|eggs,boiled egg
Egg, fried|196|13.6|0.8|14.8|1 large:46|eggs
Egg white|52|10.9|0.7|0.2|1 large:33|eggs
Tofu, firm|144|17.3|2.8|8.7|1/2 cup:126,3 oz:85|
Milk, whole|61|3.2|4.8|3.3|1 cup:244|
Milk, 2%|50|3.3|4.8|2|1 cup:244|
Milk, skim|34|3.4|5|0.1|1 cup:244|nonfat milk
Chocolate milk|83|3.2|10.4|3.4|1 cup:250|
Greek yogurt, plain nonfat|59|10.2|3.6|0.4|1 container:170,1 cup:245|yoghurt
Greek yogurt, plain whole milk|97|9|4|5|1 container:170,1 cup:245|yoghurt
Yogurt, plain whole milk|61|3.5|4.7|3.3|1 cup:245|yoghurt
Cheddar cheese|403|24.9|1.3|33.1|1 slice:28,1 oz:28|cheese
American cheese|366|18|6|30|1 slice:21|cheese
Mozzarella, part skim|254|24|2.8|16|1 oz:28|cheese
Cottage cheese, 2%|81|10.5|4.8|2.3|1 cup:226,1/2 cup:113|
Cream cheese|342|5.9|4.1|34.2|1 tbsp:14.5|
Butter|717|0.9|0.1|81|1 tbsp:14,1 tsp:5|
Ice cream, vanilla|207|3.5|23.6|11|1/2 cup:66|
Whey protein powder|400|80|10|5|1 scoop:30|protein shake,protein powder
Protein shake, ready to drink|49|9.2|1.5|0.9|1 bottle:325|protein drink
Protein bar|333|33|37|12|1 bar:60|
White rice, cooked|130|2.7|28.2|0.3|1 cup:158,1/2 cup:79|rice
Short-grain white rice, cooked|130|2.4|28.7|0.2|1 bowl:210,1 cup:186|rice,sticky rice,sushi rice,bap
Brown rice, cooked|123|2.7|25.6|1|1 cup:195|rice
Fried rice|174|6.3|25|5.5|1 cup:198|rice
Pasta, cooked|158|5.8|30.9|0.9|1 cup:140|spaghetti,noodles
Instant ramen, dry|440|9.5|62|17|1 pack:85,1 large pack:120|ramen,noodles,ramyun
White bread|266|8.9|49|3.3|1 slice:27|bread,toast
Whole wheat bread|252|12.4|43|3.5|1 slice:32|bread,toast
Bagel, plain|257|10|50|1.6|1 bagel:105|
Flour tortilla|304|8.2|50|8|1 tortilla (8 in):49|wrap
Corn tortilla|218|5.7|44.6|2.9|1 tortilla:26|
Oats, dry|379|13.2|67.7|6.5|1/2 cup:40|oatmeal,rolled oats
Oatmeal, cooked with water|71|2.5|12|1.5|1 cup:234|oats,porridge
Corn flakes|357|7.5|84|0.4|1 cup:28|cereal
Granola|471|10|64|20|1/2 cup:61|cereal
Pancake|227|6.4|28.3|9.7|1 pancake (6 in):77|pancakes
Quinoa, cooked|120|4.4|21.3|1.9|1 cup:185|
Potato, baked with skin|93|2.5|21|0.1|1 medium:173|potatoes
Sweet potato, baked|90|2|20.7|0.2|1 medium:114|
French fries|312|3.4|41|15|small:71,medium:117,large:154|fries,chips
Mashed potatoes|113|1.9|17|4.2|1 cup:210|
Banana|89|1.1|22.8|0.3|1 medium:118|
Apple|52|0.3|13.8|0.2|1 medium:182|
Orange|47|0.9|11.8|0.1|1 medium:131|
Strawberries|32|0.7|7.7|0.3|1 cup:152|
Blueberries|57|0.7|14.5|0.3|1 cup:148|
Grapes|69|0.7|18.1|0.2|1 cup:151|
Watermelon|30|0.6|7.6|0.2|1 cup:152|
Pineapple|50|0.5|13.1|0.1|1 cup:165|
Mango|60|0.8|15|0.4|1 cup:165|
Avocado|160|2|8.5|14.7|1/2 avocado:75,1 avocado:150|
Raisins|299|3.1|79|0.5|1 small box:43|
Broccoli, cooked|35|2.4|7.2|0.4|1 cup:156|
Spinach, raw|23|2.9|3.6|0.4|1 cup:30|
Romaine lettuce|17|1.2|3.3|0.3|1 cup:47|salad,lettuce
Carrots|41|0.9|9.6|0.2|1 medium:61,1 cup:128|carrot
Tomato|18|0.9|3.9|0.2|1 medium:123|
Cucumber|15|0.7|3.6|0.1|1 cup sliced:104|
Corn, cooked|96|3.4|21|1.5|1 ear:90,1 cup:145|sweet corn
Green beans, cooked|35|1.9|7.9|0.3|1 cup:125|
Peas, cooked|84|5.4|15.6|0.2|1 cup:160|
Onion|40|1.1|9.3|0.1|1 medium:110|
Bell pepper|31|1|6|0.3|1 medium:119|pepper
Kimchi|15|1.1|2.4|0.5|1/2 cup:75|
Black beans, cooked|132|8.9|23.7|0.5|1 cup:172|beans
Chickpeas, cooked|164|8.9|27.4|2.6|1 cup:164|garbanzo
Lentils, cooked|116|9|20.1|0.4|1 cup:198|
Edamame|121|11.9|8.9|5.2|1 cup:155|soybeans
Hummus|166|7.9|14.3|9.6|2 tbsp:30|
Peanut butter|588|25|20|50|1 tbsp:16,2 tbsp:32|
Almonds|579|21.2|21.6|49.9|1 oz:28|nuts
Peanuts, roasted|585|24|21.5|49.7|1 oz:28|nuts
Walnuts|654|15.2|13.7|65.2|1 oz:28|nuts
Olive oil|884|0|0|100|1 tbsp:13.5,1 tsp:4.5|oil
Mayonnaise|680|1|0.6|75|1 tbsp:13.8|mayo
Ketchup|101|1|27|0.1|1 tbsp:17|
Ranch dressing|430|1|6|45|1 tbsp:15|dressing
Soy sauce|53|8.1|4.9|0.6|1 tbsp:16|
Sugar|387|0|100|0|1 tsp:4,1 tbsp:12.5|
Honey|304|0.3|82.4|0|1 tbsp:21|
Pizza, cheese|266|11.4|33|9.7|1 slice:107|
Pizza, pepperoni|298|12.6|32|13|1 slice:111|
Hamburger, fast food|250|12|31|9|1 burger:100|burger
Cheeseburger, fast food|252|13|27|10|1 burger:119|burger
Potato chips|536|7|53|35|1 oz:28|chips,crisps
Tortilla chips|489|7|66|23|1 oz:28|chips,nachos
Popcorn, air-popped|387|13|78|4.5|1 cup:8|
Dark chocolate, 70-85%|598|7.8|46|43|1 oz:28|chocolate
Milk chocolate|535|7.7|59.4|29.7|1 bar:44|chocolate,candy
Chocolate chip cookie|488|5.4|64|24|1 cookie:16|cookies
Glazed donut|403|6|51|19|1 donut:52|doughnut
Blueberry muffin|377|4.4|54|16|1 muffin:113|
Orange juice|45|0.7|10.4|0.2|1 cup:248|juice,oj
Apple juice|46|0.1|11.3|0.1|1 cup:248|juice
Soda, cola|41|0|10.6|0|1 can (12 oz):368,20 oz bottle:613|coke,pop,soft drink
Sports drink|24|0|6|0|20 oz bottle:591|gatorade,powerade
Coffee, black|1|0.1|0|0|1 cup:237|
Latte, whole milk|40|2.1|3.2|2.1|12 oz:360,16 oz:480|coffee
`;

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-");

export const COMMON_FOODS: (FoodChoice & { words: string })[] = TABLE.trim()
  .split("\n")
  .map((line) => {
    const [name, cal, p, c, f, portions, aliases] = line.split("|");
    return {
      key: "common:" + slug(name),
      name,
      per100: { cal: +cal, p: +p, c: +c, f: +f },
      portions: portions.split(",").map((x) => {
        const i = x.lastIndexOf(":");
        return { label: x.slice(0, i), g: +x.slice(i + 1) };
      }),
      source: "common" as const,
      words: (name + " " + (aliases ?? ""))
        .toLowerCase()
        .replace(/[^a-z0-9% ]+/g, " "),
    };
  });

/** Ranks built-in foods for a search: names that start with the words first. */
export const searchCommon = (q: string, limit = 12) => {
  const terms = q
    .toLowerCase()
    .replace(/[^a-z0-9% ]+/g, " ")
    .split(/\s+/)
    .filter(Boolean);
  if (!terms.length) return [];
  const scored: { f: FoodChoice; s: number }[] = [];
  for (const f of COMMON_FOODS) {
    let s = 0;
    for (const t of terms) {
      const at = f.words.indexOf(t);
      if (at < 0) {
        // allow simple plurals: "eggs" finds "egg"
        const stem = t.replace(/(es|s)$/, "");
        if (stem.length < 3 || f.words.indexOf(stem) < 0) {
          s = -1;
          break;
        }
        s += 1;
      } else s += at === 0 ? 4 : f.words[at - 1] === " " ? 3 : 1;
    }
    if (s > 0) scored.push({ f, s: s - f.name.length / 200 });
  }
  return scored
    .sort((a, b) => b.s - a.s)
    .slice(0, limit)
    .map((x) => x.f);
};
