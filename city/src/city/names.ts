// What everyone is called.
import { hash } from './city.ts';

const FIRST = [...new Set(`
Mochi Biscuit Tofu Pickle Pudding Waffles Noodle Bean Peanut Button Socks Mittens Whiskers Marmalade Ginger Pumpkin Olive Poppy Clementine Figaro
Salem Luna Nugget Pancake Dumpling Sushi Miso Sesame Ziggy Pepper Cinnamon Nutmeg Toffee Crumpet Scone Muffin Teacake Custard Truffle Bramble
Clover Daisy Willow Hazel Acorn Conker Pebble Smudge Patches Domino Dotty Fidget Boots Tinker Pixie Gizmo Sprout Radish Turnip Parsnip
Kipper Haddock Sardine Anchovy Prawn Winkle Bubbles Squeak Tigger Simba Felix Tom Duchess Minnie Meowly Purrcy Clawdia Catsby Pawla Fuzz
Apricot Mango Papaya Kiwi Lychee Peaches Plum Damson Quince Fig Date Raisin Sultana Currant Cherry Berry Blueberry Raspberry Strawberry Cranberry
Gooseberry Mulberry Elderberry Huckleberry Tangerine Satsuma Mandarin Kumquat Lemon Lime Melon Pomelo Yuzu Banana Coconut Pineapple Guava Persimmon Rhubarb Juniper
Basil Rosemary Thyme Sage Parsley Dill Fennel Chive Tarragon Oregano Saffron Paprika Turmeric Cumin Cardamom Clove Anise Vanilla Ginseng Wasabi
Maple Birch Aspen Rowan Alder Cedar Linden Elm Ash Oakley Laurel Myrtle Holly Ivy Fern Moss Heather Thistle Nettle Bracken
Rosie Lily Violet Iris Primrose Petunia Marigold Buttercup Bluebell Snowdrop Tulip Peony Dahlia Zinnia Lavender Jasmine Camellia Magnolia Orchid Pansy
Foxglove Honeysuckle Hyacinth Crocus Freesia Begonia Posy Blossom Petal Bud Twig Leaf Meadow Hedge Berrie Barley Oats Rye Millet Quinoa
Brioche Croissant Baguette Bagel Pretzel Ciabatta Focaccia Bun Crouton Crumble Crumbs Cobbler Trifle Tiramisu Cannoli Gelato Sorbet Sundae Parfait Fudge
Caramel Praline Nougat Bonbon Truffles Marzipan Meringue Macaron Eclair Profiterole Doughnut Cupcake Cookie Brownie Blondie Flapjack Shortbread Gingersnap Hobnob Digestive
Bourbon Garibaldi Jammy Dodger Wafer Cracker Popcorn Crisps Nacho Taco Burrito Tamale Churro Empanada Falafel Hummus Pitta Halloumi Feta Brie
Cheddar Gouda Stilton Edam Parmesan Mozzarella Ricotta Camembert Gruyere Wensleydale Butter Marmite Chutney Gravy Yorkie Bubble Mash Spud Tater Chip
Ravioli Gnocchi Linguine Penne Fusilli Macaroni Spaghetti Orzo Rigatoni Tortellini Pesto Risotto Polenta Arancini Calzone Pepperoni Meatball Schnitzel Strudel Goulash
Ramen Udon Soba Onigiri Tempura Gyoza Edamame Nori Matcha Sencha Oolong Chai Darjeeling Assam Lapsang Mocha Latte Cappuccino Espresso Macchiato
Cocoa Horlicks Ovaltine Cordial Fizz Pop Soda Cola Sherbet Lolly Jellybean Gumdrop Humbug Liquorice Bullseye Pastille Smartie Tango Twix Rolo
Salmon Trout Tuna Mackerel Herring Pilchard Sprat Minnow Guppy Tetra Koi Cod Plaice Halibut Turbot Sole Whitebait Bream Perch Tench
Shrimp Scampi Crab Lobster Cockle Mussel Oyster Scallop Limpet Barnacle Whelk Periwinkle Urchin Starfish Seahorse Narwhal Dolphin Puffin Pelican Penguin
Robin Wren Sparrow Finch Linnet Starling Magpie Jackdaw Rook Raven Jay Swift Swallow Martin Lark Thrush Nightingale Kestrel Merlin Osprey
Badger Otter Beaver Hedgehog Squirrel Dormouse Vole Mole Stoat Weasel Rabbit Hare Fox Bear Wolf Tiger Lion Leopard Panther Cheetah
Panda Koala Wombat Quokka Bilby Meerkat Lemur Gecko Newt Tadpole Froggy Toadie Beetle Ladybird Bumble Honeybee Moth Cricket Grasshopper Firefly
Sunny Sunshine Sunbeam Rainbow Drizzle Puddle Misty Foggy Frosty Snowy Snowflake Icicle Blizzard Breeze Gale Storm Thunder Lightning Cloudy Dewdrop
Dusk Dawn Twilight Midnight Moonbeam Starlight Comet Cosmo Nova Nebula Orion Vega Lyra Rigel Sirius Altair Pluto Neptune Saturn Jupiter
Mercury Mars Venus Apollo Rocket Sputnik Astro Orbit Eclipse Meteor Galaxy Zodiac Leo Gemini Aries Libra Virgo Scorpio Juno Hera
Zeus Athena Hermes Artemis Persephone Hades Ares Poseidon Atlas Pandora Calypso Circe Odysseus Achilles Hector Helios Selene Echo Narcissus Phoebe
Thor Loki Odin Freya Frigg Baldur Isis Osiris Bastet Anubis Horus Cleo Pharaoh Nefertiti Ramses Merlinda Morgana Lancelot Galahad Percival
Arthur Guinevere Gawain Tristan Isolde Robinhood Marian Tuck Romeo Juliet Hamlet Ophelia Othello Macbeth Banquo Puck Oberon Titania Bottom Falstaff
Sherlock Watson Moriarty Marple Poirot Hastings Columbo Dickens Austen Bronte Tolkien Bilbo Frodo Gandalf Pippin Merry Samwise Aslan Lucy Edmund
Alice Hatter Dinah Cheshire Dormy Wendy Peterkin Tinkerbell Nana Smee Paddington Rupert Pooh Piglet Eeyore Roo Tigs Moomin Snufkin Snork
Bagpuss Custardine Professor Yaffle Madeleine Zebedee Dougal Florence Dylan Ermintrude Noggin Clanger Womble Orinoco Tobermory Bungo Tomsk Wellington Bulgaria Postman Jess
Mozart Beethoven Bach Chopin Liszt Debussy Vivaldi Handel Elgar Holst Ravel Satie Brahms Puccini Verdi Bizet Rossini Tchaikovsky Minuet Sonata
Allegro Piccolo Cello Viola Banjo Ukulele Bongo Tambourine Maraca Kazoo Harmonica Trumpet Bugle Oboe Bassoon Clarinet Melody Harmony Tempo Jazz
Elvis Ringo Bowie Ziggurat Freddie Elton Dolly Cher Aretha Ella Billie Nina Otis Marvin Stevie Prince Kylie Adele Bjork Enya
Picasso Monet Manet Matisse Degas Cezanne Rembrandt Vermeer Titian Raphael Donatello Leonardo Botticelli Frida Kahlo Klimt Miro Dali Warhol Banksy
Scarlet Crimson Ruby Garnet Coral Rouge Amber Topaz Citrine Goldie Honey Butterscotch Sandy Fawn Umber Sienna Ochre Rusty Copper Bronze
Emerald Jade Mint Pistachio Fernando Sapphire Indigo Cobalt Azure Teal Turquoise Lapis Denim Navy Lilac Mauve Amethyst Opal Pearl Ivory
Silver Sterling Chrome Pewter Slate Flint Granite Marble Quartz Onyx Jet Ebony Inky Shadow Sooty Smoky Cinders Ember Charcoal Coal
Blackberry Panthera Licorice Bandit Rascal Scamp Rogue Pirate Captain Skipper Bosun Admiral Colonel Major Sergeant Corporal Biggles Ace Maverick Goose
Baron Baroness Countess Earl Viscount Marquis Princess Queenie Rex Regina Majesty Contessa Tsar Sultan Rajah Maharani Emperor Empress Lord Lady
Archie Alfie Bertie Charlie Dexter Eddie Frankie Georgie Harvey Izzy Jasper Kit Lenny Monty Ned Oscar Percy Quincy Reggie Stanley
Teddy Ulysses Vinny Wilbur Xander Yogi Zack Barnaby Bartholomew Benedict Cedric Cuthbert Cornelius Digby Dudley Ernest Eustace Fergus Finnegan Gilbert
Godfrey Gulliver Horatio Humphrey Ignatius Ivor Jeeves Jolyon Kingsley Lionel Ludo Mortimer Montague Neville Norbert Oswald Otto Phineas Quentin Rufus
Seymour Sebastian Thaddeus Theodore Tarquin Ulric Vincent Walter Winston Wolfgang Xavier Yorick Zebulon Angus Hamish Morag Isla Skye Ailsa Fionnuala
Agatha Beatrix Bettina Celeste Cordelia Delilah Dorothea Edith Eleanor Esme Euphemia Fifi Flossie Genevieve Gertie Greta Henrietta Hettie Imogen Ingrid
Josephine Kitty Lottie Lulu Mabel Maisie Matilda Mavis Mildred Millie Mimi Minerva Nellie Nettie Odette Opaline Ottilie Pearlie Penelope Phoenix
Prudence Queenette Ramona Roxy Sabrina Saffy Selma Suki Sybil Tabitha Tallulah Tilly Trixie Ursula Valentine Vera Victoria Wilhelmina Winifred Yvette
Zelda Zara Zoe Bella Coco Gigi Kiki Lola Nala Nori-Mae Pippa Penny Polly Tess Tia Tilda Toto Ollie Milo Max
Loki-Lou Leo-Lou Smokey Tiger-Lily Gatsby Dorian Hemingway Socrates Plato Aristotle Pythagoras Euclid Archimedes Newton Darwin Einstein Curie Tesla Edison Galileo
Copernicus Kepler Hubble Hawking Turing Lovelace Pascal Fermat Fibonacci Schrodinger Pavlov Freud Marx Machiavelli Napoleon Nelson Caesar Brutus Cicero Nero
Pocket Zipper Velcro Bobbin Thimble Stitch Pompom Tassel Ribbon Corduroy Tweed Velvet Satin Gingham Tartan Paisley Fleece Cardigan Wellie Slipper
Bobble Beanie Fedora Trilby Bowler Bonnet Bowtie Cravat Doily Teapot Kettle Teaspoon Ladle Whisk Spatula Crumbly Dusty Fluff Fluffy Fuzzball
Wobble Wiggle Waddle Wriggle Tumble Bumbles Fumble Doodle Dawdle Diddle Dazzle Sizzle Frazzle Pizzazz Razzle Snuggles Cuddles Nuzzle Snooze Dozy
Yawn Dreamy Sleepy Napper Pillow Duvet Blanket Quilt Cushion Hammock Zippy Dash Turbo Bolt Flash Nitro Diesel Vespa Morris Beetroot
Artichoke Asparagus Aubergine Broccoli Cabbage Carrot Cauli Celery Courgette Cress Kale Leek Lettuce Marrow Mushroom Okra Onion Pea Shallot Swede
Truffleton Chestnut Walnut Pecan Cashew Almond Hazelnut Macadamia Pistache Pinecone Pine Bonsai Bamboo Cactus Succulent Dandelion Lentil Chickpea Kidney Pinto
Oslo Paris Rio Lima Cairo Dakar Tokyo Kyoto Osaka Delhi Havana Lisbon Porto Madrid Seville Milan Roma Siena Verona Venice
Vienna Prague Berlin Hamburg Bremen Geneva Zurich Bruges Dublin Cork Galway Cardiff Conwy Dundee Aberdeen Brighton Cromer Holt Norwich Yarmouth
Sheringham Wroxham Dakota Montana Denver Dallas Austin Memphis Savannah Georgia Carolina Virginia Sydney Adelaide Perth Kiwiana Bali Fiji Tonga Samoa
`.trim().split(/\s+/))];
const LAST = `
Whiskerton Pawsworth Fluffington Purrington Meowington Clawford Tailsworth Napperton Snoozebury Mousley Furrow Catterick Pouncewell Biscuitmaker Creamwell Fishwick Sunpuddle Windowsill Boxworth Yarnley
Tunbridge Scratchley Kneadham Tabbington Longtail Softpaw Quickpaw Velvetpaw Muddypaw Featherchase Milkwood Butterfield Saucer Dreamwell Hissington Mewbury Stretchley Curlwood Warmlap Teatime
Pebblebeck Thistledown Bramblewick Honeycombe Applegarth Marshmallow Puddlefoot Bumblethorpe Crumbleton Picklesworth Puddingham Nibbleton Twitchett Whimsey Merryweather Goodfellow Featherstone Littlewood Greengrass Hollybrook
`.trim().split(/\s+/);

// Picked at random, so now and then two cats are both called Biscuit. A few use their surname.
export const nameOf = (id: number) => FIRST[Math.floor(hash(id, 61) * FIRST.length)] + (hash(id, 62) < 0.2 ? ` ${LAST[Math.floor(hash(id, 63) * LAST.length)]}` : '');
