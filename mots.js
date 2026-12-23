/* Les paires de mots, classées par thème.
   Une paire par ligne, au format : mot A | mot B
   Le jeu tire au sort lequel des deux va aux civils. */
var THEMES = {
general: { nom: "Vie courante", paires: `
Fauteuil | Chaise
Vase | Bouteille
Beurre | Margarine
Médecin | Infirmier
Pompier | Policier
École | Université
Roi | Président
Bébé | Ado
Livre | Journal
Montre | Horloge
Lunettes | Jumelles
Chaussette | Gant
Jupe | Robe
Boulanger | Boucher
Banque | La Poste
Cimetière | Église
Hôpital | Pharmacie
Frère | Sœur
Amour | Amitié
Rêve | Cauchemar
Noël | Pâques
Hiver | Automne
Moustache | Barbe
Collier | Bracelet
Dentiste | Coiffeur
Argent | Or
Zoo | Cirque
Magicien | Clown
Loto | Casino
Shampoing | Savon
Poupée | Peluche
Puzzle | Échecs
Facteur | Livreur
Zara | H&M` },
foot: { nom: "Foot", paires: `
Penalty | Coup franc
Corner | Touche
Carton jaune | Carton rouge
Gardien | Défenseur
Mbappé | Haaland
Messi | Ronaldo
Zidane | Platini
PSG | OM
OL | Monaco
Real | Barça
Nike | Adidas
Coupe du monde | Euro
Petit pont | Roulette
Crampons | Maillot
Mi-temps | Prolongation
Hors-jeu | Faute
Neymar | Vinicius
Liverpool | Arsenal
Juventus | Milan
But | Passe
Derby | Finale
Five | Futsal` },
bouffe: { nom: "Bouffe", paires: `
McDo | Burger King
KFC | Quick
Coca | Pepsi
Nutella | Confiture
Kebab | Tacos
Pizza | Quiche
Raclette | Fondue
Crêpe | Gaufre
Croissant | Brioche
Ketchup | Mayonnaise
Sushi | Maki
Burger | Hot-dog
Frites | Chips
Café | Thé
Glace | Yaourt
Pâtes | Riz
Fraise | Framboise
Pomme | Poire
Banane | Mangue
Orange | Citron
Kinder | Twix
Haribo | Carambar
Évian | Perrier
Red Bull | Monster
Donut | Muffin
Camembert | Roquefort
Jambon | Saucisson
Poulet | Canard
Sel | Poivre
Avocat | Kiwi` },
films: { nom: "Films et séries", paires: `
Série | Film
Netflix | Disney+
Titanic | Avatar
Harry Potter | Narnia
Batman | Superman
Spider-Man | Iron Man
Star Wars | Star Trek
James Bond | OSS 117
Shrek | Nemo
Rambo | Rocky
Dracula | Frankenstein
Zombie | Vampire
Matrix | Inception
Narcos | Breaking Bad
Simpson | South Park
Naruto | One Piece
Dragon Ball | Pokémon
Gladiator | Troie
King Kong | Godzilla
Pop-corn | Bonbon
Cinéma | Théâtre
Astérix | Tintin
Joker | Dark Vador
Toy Story | Cars
Koh-Lanta | Fort Boyard
The Voice | Star Academy` },
soiree: { nom: "Soirée", paires: `
Karaoké | Blind test
Boîte | Bar
Videur | DJ
Champagne | Cidre
Bière | Vin
Mojito | Spritz
Vodka | Whisky
Rhum | Tequila
Shooter | Cocktail
Anniversaire | Mariage
Beer-pong | Baby-foot
Apéro | Brunch
Poker | Blackjack
Uno | Monopoly
Chicha | Cigarette
Pyjama | Costume
After | Before
Feu d'artifice | Pétard
Halloween | Carnaval
Billard | Flipper` },
boulot: { nom: "Boulot", paires: `
Réunion | Visio
Stagiaire | Alternant
Patron | Collègue
Télétravail | Open space
CV | Diplôme
Prime | Augmentation
Démission | Chômage
Lundi | Vendredi
Congés | Arrêt maladie
Entretien | Examen
Excel | PowerPoint
Badge | Casier
Imprimante | Scanner
Grève | Manif
Mail | Courrier
Électricien | Maçon
Cuisinier | Serveur
RH | Comptable
Cantine | Food truck
CDI | Intérim` },
voyage: { nom: "Voyage", paires: `
Avion | Hélicoptère
Passeport | Visa
Hôtel | Camping
Plage | Piscine
Masque | Tuba
Bateau | Voilier
Valise | Sac à dos
Désert | Savane
New York | Londres
Tour Eiffel | Big Ben
Espagne | Italie
Maroc | Tunisie
Dubaï | Miami
Grèce | Portugal
Airbnb | Booking
Volcan | Geyser
Montagne | Colline
Ryanair | easyJet
Bali | Thaïlande
Disneyland | Parc Astérix
Gare | Aéroport
Mer | Lac
Paris | Marseille
Corse | Bretagne` },
maison: { nom: "Maison", paires: `
Canapé | Lit
Douche | Bain
Aspirateur | Balai
Miroir | Fenêtre
Lave-linge | Lave-vaisselle
Oreiller | Couette
Réveil | Minuteur
Four | Micro-ondes
Parapluie | Manteau
Bougie | Lampe
Poubelle | Cendrier
Clé | Cadenas
Escalier | Ascenseur
Balcon | Terrasse
Papier toilette | Mouchoir
Claquettes | Tongs
Frigo | Congélateur
Ikea | Leroy Merlin
Fourchette | Cuillère
Assiette | Bol
Télé | Ordinateur
Porte | Portail
Brosse à dents | Dentifrice
Casserole | Poêle` },
musique: { nom: "Musique", paires: `
Guitare | Violon
Batterie | Percussions
Piano | Accordéon
Rap | Slam
Rock | Métal
Jazz | Blues
Techno | Disco
Michael Jackson | Prince
Daft Punk | David Guetta
Johnny | Sardou
Jul | SCH
Ninho | Booba
Vinyle | CD
Casque audio | Écouteurs
Festival | Concert
Beyoncé | Rihanna
Drake | Eminem
Spotify | Deezer
Aya Nakamura | Angèle
Chorale | Fanfare
Flûte | Harmonica
Stromae | Gims
Micro | Enceinte
Shakira | Madonna` },
sport: { nom: "Sport", paires: `
Tennis | Badminton
Boxe | MMA
Judo | Karaté
Marathon | Sprint
Natation | Plongée
Basket | Handball
Ski | Snowboard
Surf | Skate
Escalade | Parapente
Golf | Mini-golf
Musculation | Yoga
Tour de France | Formule 1
Médaille | Coupe
Pétanque | Bowling
Escrime | Tir à l'arc
Équitation | Rodéo
Ping-pong | Padel
Nadal | Federer
LeBron | Jordan
Decathlon | Intersport
Pompes | Abdos
Coach | Kiné
Rugby | Volley` },
nature: { nom: "Animaux et nature", paires: `
Chien | Loup
Chat | Tigre
Lion | Panthère
Requin | Dauphin
Pingouin | Phoque
Abeille | Guêpe
Crocodile | Lézard
Cheval | Âne
Aigle | Perroquet
Araignée | Scorpion
Grenouille | Tortue
Orage | Tempête
Cascade | Rivière
Forêt | Jungle
Neige | Grêle
Cactus | Rose
Kangourou | Lapin
Taupe | Hérisson
Pieuvre | Méduse
Singe | Gorille
Rat | Hamster
Cochon | Sanglier
Poule | Pigeon
Serpent | Ver de terre
Ours | Panda` },
tech: { nom: "Tech et internet", paires: `
WhatsApp | Messenger
Instagram | TikTok
YouTube | Twitch
iPhone | Samsung
Tablette | Liseuse
Wi-Fi | Bluetooth
Mot de passe | Code PIN
Emoji | GIF
Hacker | Geek
Drone | Robot
PlayStation | Xbox
Fortnite | Call of Duty
FIFA | GTA
Mario | Sonic
Minecraft | Roblox
Google | ChatGPT
Amazon | Vinted
Snapchat | BeReal
Facebook | Twitter
Podcast | Radio
Spam | Pub
GPS | Waze
Chargeur | Multiprise
Siri | Alexa
Appel | SMS
Uber | BlaBlaCar
Tinder | LinkedIn` },
route: { nom: "Voiture et route", paires: `
Moto | Scooter
Trottinette | Vélo
Volant | Guidon
Permis | Carte grise
Radar | Péage
Embouteillage | Feu rouge
Ferrari | Lamborghini
Porsche | Audi
Mercedes | BMW
Peugeot | Renault
Tesla | Toyota
Klaxon | Sirène
Airbag | Frein
Rond-point | Carrefour
Garagiste | Carrossier
Pneu | Jante
Essence | Diesel
Créneau | Demi-tour
Métro | Tramway
Camion | Bus
Limousine | Décapotable
Dépanneuse | Ambulance
Rétroviseur | Pare-brise
Clio | Twingo` }
};

/* Mots en plus pour Mot de passe, séparés par des virgules. Que des mots simples, en un seul mot. */
var SIMPLES = {
general: "Soleil, Lune, Maison, Voiture, Téléphone, Chapeau, Parfum, Bague, Sourire, Larme, Cœur, Main, Pied, Nez, Bouche, Oreille, Cheveux, Dent, Ventre, Dos, Genou, Reine, Princesse, Château, Trésor, Pirate, Sorcière, Fantôme, Monstre, Géant, Fée, Dragon, Prison, Voleur, Juge, Bibliothèque, Crayon, Stylo, Gomme, Cahier, Cartable, Récréation, Vacances, Maman, Papa, Mamie, Papi, Cousin, Voisin, Ami, Ceinture, Pantalon, Chemise, Pull, Chaussure, Bottes, Bonnet, Écharpe, Cravate, Bouton, Aiguille, Ballon, Toboggan, Balançoire, Marelle, Billes, Lutin, Squelette, Cerveau, Rhume, Fièvre, Colère, Peur, Secret, Mensonge, Blague, Cadeau, Calendrier, Minuit, Matin, Semaine, Ferme, Marché, Fontaine, Statue, Photo, Dessin, Peinture, Musée, Drapeau, Carte, Lettre, Timbre, Feu, Fumée, Glaçon, Ombre, Astronaute, Planète, Étoile, Fusée",
bouffe: "Fromage, Pain, Baguette, Gâteau, Chocolat, Sucre, Miel, Lait, Eau, Soupe, Salade, Tomate, Carotte, Patate, Oignon, Ail, Champignon, Ananas, Melon, Pastèque, Cerise, Raisin, Noisette, Cacahuète, Steak, Saucisse, Poisson, Saumon, Crevette, Moule, Œuf, Omelette, Moutarde, Piment, Spaghetti, Lasagnes, Couscous, Sandwich, Barbecue, Chantilly, Cookie, Tarte, Macaron, Sirop, Restaurant, Menu, Cuisine, Dessert",
foot: "Stade, Arbitre, Entraîneur, Capitaine, Supporter, Tacle, Dribble, Tête, Poteau, Filet, Mur, Pelouse, Attaquant, Remplaçant, Vestiaire, Banc, Tribune, Transfert, Blessure, Tir, Lucarne, Triplé, Champion, Équipe",
films: "Acteur, Oscar, Dinosaure, Western, Méchant, Héros, Cape, Sabre, Espion, Extraterrestre, Projecteur, Écran, Scénario, Studio, Caméra, Affiche, Doublage, Comédie, Horreur, Momie, Ninja, Gangster",
soiree: "Danse, Fête, Confettis, Déguisement, Slow, Paille, Bisou, Drague, Bouchon, Verre, Playlist, Tatouage, Pourboire, Invité, Surprise, Discours, Discothèque, Toast, Ivresse, Sieste, Perruque",
boulot: "Bureau, Agrafeuse, Retraite, Client, Contrat, Salaire, Facture, Usine, Formation, Secrétaire, Chef, Signature, Agenda, Promotion, Badgeuse, Chantier, Plombier, Fermier, Pilote, Caissier, Menuisier, Peintre, Jardinier, Vétérinaire, Professeur, Journaliste, Photographe, Retard, Pause",
voyage: "Train, Douane, Souvenir, Safari, Chameau, Igloo, Hamac, Tente, Palmier, Cocotier, Sable, Île, Japon, Australie, Afrique, Chine, Brésil, Mexique, Égypte, Pyramide, Venise, Rome, Boussole, Guide, Moustique, Croisière, Bronzage, Vague, Coquillage, Randonnée, Billet, Wagon",
maison: "Table, Marteau, Échelle, Serrure, Cheminée, Tapis, Rideau, Grenier, Cave, Robinet, Ampoule, Ciseaux, Aimant, Cintre, Tiroir, Éponge, Tournevis, Clou, Jardin, Tondeuse, Toilettes, Baignoire, Lavabo, Armoire, Étagère, Placard, Couteau, Bouilloire, Cafetière, Serviette, Drap, Coussin, Télécommande, Toit, Garage, Sonnette, Pelle, Arrosoir, Seau",
musique: "Chanteur, Trompette, Saxophone, Harpe, Reggae, Berceuse, Tambour, Clip, Album, Silence, Triangle, Sifflet, Opéra, Refrain, Paroles, Danseuse, Orchestre, Tube, Platine, Solo, Duo, Scène, Fan, Autographe",
sport: "Podium, Trampoline, Haltère, Patinage, Crampe, Gymnastique, Relais, Raquette, Sumo, Canoë, Fléchettes, Course, Chrono, Record, Échauffement, Sueur, Muscle, Plongeoir, Panier, Voile, Luge",
nature: "Éléphant, Girafe, Autruche, Hibou, Escargot, Caméléon, Zèbre, Paresseux, Écureuil, Vache, Mouton, Chèvre, Coq, Poussin, Papillon, Fourmi, Coccinelle, Mouche, Baleine, Poulpe, Crabe, Dinde, Renard, Cerf, Koala, Girouette, Tornade, Avalanche, Éclair, Tonnerre, Pluie, Nuage, Vent, Brouillard, Tournesol, Tulipe, Arbre, Feuille, Herbe, Sapin, Champ, Plume, Nid, Aquarium",
tech: "Clavier, Souris, Satellite, Virus, Webcam, Notification, Streaming, Arobase, Pixel, Casque, Selfie, Fibre, Câble, Vidéo, Abonné, Influenceur, Manette, Site, Internet",
route: "Autoroute, Tracteur, Coffre, Parking, Tunnel, Pont, Clignotant, Caravane, Taxi, Amende, Dérapage, Karting, Moteur, Trottoir, Virage, Accident, Plaque, Panneau, Rallye, Siège, Phare, Portière, Vitesse, Conducteur"
};

/* Mot de passe reprend aussi les mots des paires, sauf les mots composés et ceux-ci, trop durs à faire deviner. */
var TROP_DURS = "Geyser Intérim Liseuse Multiprise Margarine Percussions Comptable Alternant Cendrier Portail Jante Carrossier Slam Blues Grêle Visa Télétravail Manif Minuteur Congés Entretien Prime Podcast Spam Phoque Savane Colline Roulette Derby Futsal Guidon Airbag Créneau Péage Fanfare Chorale Rodéo Escrime Intersport Booking".split(" ");

/* Thèmes cochés d'office. Les autres (foot, films...) s'ajoutent si on veut. */
var GENERAUX = ["general", "bouffe", "maison", "nature", "voyage", "soiree", "boulot"];

var PAIRES = [];
Object.keys(THEMES).forEach(function (t) {
  THEMES[t].paires.trim().split("\n").forEach(function (l) {
    var m = l.split("|");
    PAIRES.push({ id: m[0].trim() + "|" + m[1].trim(), a: m[0].trim(), b: m[1].trim(), theme: t });
  });
});
if (typeof module !== "undefined") module.exports = { THEMES: THEMES, SIMPLES: SIMPLES, GENERAUX: GENERAUX, PAIRES: PAIRES };
