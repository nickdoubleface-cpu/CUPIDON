import type { AvatarFamily, AvatarSpec, GenderCode, HairStyleType, OutfitType } from '../types';

export const AVATAR_FAMILIES: AvatarFamily[] = [
  {
    id: 'soleil-dor',
    index: 1,
    name: "Soleil d'Or",
    subtitle: 'Karayib & Tropikal',
    description:
      'Po dore/nwa briyan, cheve locs/coils/waves byen defini, rad len oswa resort luxury, chalè, karismatik, sensuel natirèl.',
    accentHex: '#F5C451',
    rimHex: '#FF8A4C',
  },
  {
    id: 'velvet-noir',
    index: 2,
    name: 'Velvet Noir',
    subtitle: 'Chic & Mistè',
    description:
      'Silwèt élégan, kostim/wòb swa nwa, je pèsan, jaloux an silans, sediksyon dous ak kontwole.',
    accentHex: '#C48B9F',
    rimHex: '#D91E5B',
  },
  {
    id: 'neon-nuit',
    index: 3,
    name: 'Néon Nuit',
    subtitle: 'Cyber-Romantik',
    description:
      'Refleksyon cyberpunk dous, kwafur asimetrik, aksèswè iridescent, jwe, rapid, trè ekspresif.',
    accentHex: '#FF2E7E',
    rimHex: '#00E5FF',
  },
  {
    id: 'jardin-deden',
    index: 4,
    name: "Jardin d'Éden",
    subtitle: 'Poetik & Dou',
    description:
      'Ti souri soft, rad pastèl/organza, timide okòmansman, atachman pwofon, koute anpil.',
    accentHex: '#C4A1FF',
    rimHex: '#9EB8FF',
  },
  {
    id: 'haute-couture',
    index: 5,
    name: 'Haute Couture',
    subtitle: 'Glamour & Power',
    description:
      'Pò de tèt royèl, bijou lò, konfyans total, egzijan, flirt ak otorite.',
    accentHex: '#E8B949',
    rimHex: '#FF5E94',
  },
  {
    id: 'cote-sauvage',
    index: 6,
    name: 'Côte Sauvage',
    subtitle: 'Atlantik & Lib',
    description:
      'Sun-kissed, athletic lean, street-luxury, espontane, humour rapid, pa renmen atant.',
    accentHex: '#FF7849',
    rimHex: '#FFB347',
  },
  {
    id: 'minuit-rouge',
    index: 7,
    name: 'Minuit Rouge',
    subtitle: 'Pasione & Dram',
    description:
      'Kontras fò wouj/nwa, gade entans, jaloux vizib, konvèsasyon ki monte vit an tansyon.',
    accentHex: '#E62E4D',
    rimHex: '#FF2A1F',
  },
  {
    id: 'cristal-nord',
    index: 8,
    name: 'Cristal Nord',
    subtitle: 'Minimalis & Kalm',
    description:
      'Liy pwòp, monochrome krèm/gri, ton trankil, ironi sibtil, difisil pou dekonpoze.',
    accentHex: '#B6C9E8',
    rimHex: '#8EA8FF',
  },
  {
    id: 'boheme-lumiere',
    index: 9,
    name: 'Bohème Lumière',
    subtitle: 'Atis & Rèv',
    description:
      'Melanj twal trikote, tatouaj ankrè, empathique, imajinasyon aktif, rakonte istwa.',
    accentHex: '#D89664',
    rimHex: '#E2A4FF',
  },
  {
    id: 'legende-vip',
    index: 10,
    name: 'Légende VIP',
    subtitle: 'Ikòn Eksklizif',
    description:
      'Efè patikil lò, tailoring eksepsyonèl, aura dominan, repons mezire, pou sèn espesyal.',
    accentHex: '#F5C451',
    rimHex: '#FFD56B',
    isVip: true,
  },
];

interface RawEntry {
  id: string;
  familyId: string;
  title: string;
  desc: string;
}

const RAW_CATALOG: RawEntry[] = [
  // 1. Soleil d'Or (CUP-001 – CUP-010)
  { id: 'CUP-001', familyId: 'soleil-dor', title: "Soleil d'Or 01", desc: 'Fanm nwa ebony, cheve knotless long, wòb lò likid, gade chofe & akeyan.' },
  { id: 'CUP-002', familyId: 'soleil-dor', title: "Soleil d'Or 02", desc: 'Gason mahogany, bab byen tale, chemiz ouvè ivory, souri konfyans.' },
  { id: 'CUP-003', familyId: 'soleil-dor', title: "Soleil d'Or 03", desc: 'Fanm metis caramel, boukl volim, crop swa, flirt solèy.' },
  { id: 'CUP-004', familyId: 'soleil-dor', title: "Soleil d'Or 04", desc: 'Gason po nwa fonse, fade pwòp, tank koton epè, karismatik.' },
  { id: 'CUP-005', familyId: 'soleil-dor', title: "Soleil d'Or 05", desc: 'Androjin po dore, braids fen, kimono twopikal, dous & enigmatik.' },
  { id: 'CUP-006', familyId: 'soleil-dor', title: "Soleil d'Or 06", desc: 'Fanm amber, waves mouye, halter vè, dinamik.' },
  { id: 'CUP-007', familyId: 'soleil-dor', title: "Soleil d'Or 07", desc: 'Gason bronze, cheve twists, linen set sab, kalm & charmant.' },
  { id: 'CUP-008', familyId: 'soleil-dor', title: "Soleil d'Or 08", desc: 'Fanm nwa satin, pixie kout, zanno hoops lò, vivan.' },
  { id: 'CUP-009', familyId: 'soleil-dor', title: "Soleil d'Or 09", desc: 'Gason cocoa, curls kout, polo trikote, amikal & taquin.' },
  { id: 'CUP-010', familyId: 'soleil-dor', title: "Soleil d'Or 10", desc: 'Fanm honey, cheve waterfall, wòb wrap kouray, sensuel.' },

  // 2. Velvet Noir (CUP-011 – CUP-020)
  { id: 'CUP-011', familyId: 'velvet-noir', title: 'Velvet Noir 01', desc: 'Fanm obsidian, sleek bob, blazer san anyen anba, mistè.' },
  { id: 'CUP-012', familyId: 'velvet-noir', title: 'Velvet Noir 02', desc: 'Gason espresso, turtleneck nwa, gade fiks, pwoteksyon jalou.' },
  { id: 'CUP-013', familyId: 'velvet-noir', title: 'Velvet Noir 03', desc: 'Fanm umber, velvet slip dress, choker fin, slow burn.' },
  { id: 'CUP-014', familyId: 'velvet-noir', title: 'Velvet Noir 04', desc: 'Gason charcoal, dreadlocks mare dèyè, manto kout, composed.' },
  { id: 'CUP-015', familyId: 'velvet-noir', title: 'Velvet Noir 05', desc: 'Androjin slate, wet look cheve, harness sibtil, magnèt.' },
  { id: 'CUP-016', familyId: 'velvet-noir', title: 'Velvet Noir 06', desc: 'Fanm mocha, cat-eye prononse, gan dantèl, tease.' },
  { id: 'CUP-017', familyId: 'velvet-noir', title: 'Velvet Noir 07', desc: 'Gason noir, clean shave, silk shirt boutonnen mwatye, dominant.' },
  { id: 'CUP-018', familyId: 'velvet-noir', title: 'Velvet Noir 08', desc: 'Fanm chestnut, curtain bangs, corset saten, possessive.' },
  { id: 'CUP-019', familyId: 'velvet-noir', title: 'Velvet Noir 09', desc: 'Gason mahogany fonse, low fade, trench kout, stoic.' },
  { id: 'CUP-020', familyId: 'velvet-noir', title: 'Velvet Noir 10', desc: 'Fanm onyx, cheve trè long dwat, cutout nwa, hypnotic.' },

  // 3. Néon Nuit (CUP-021 – CUP-030)
  { id: 'CUP-021', familyId: 'neon-nuit', title: 'Néon Nuit 01', desc: 'Fanm cyber-bronze, neon pink refleksyon, visor transparan, bold.' },
  { id: 'CUP-022', familyId: 'neon-nuit', title: 'Néon Nuit 02', desc: 'Gason indigo, jacket reflective, sparks kout, electric.' },
  { id: 'CUP-023', familyId: 'neon-nuit', title: 'Néon Nuit 03', desc: 'Fanm peach, twin-tails gloss, mesh iridescent, playful.' },
  { id: 'CUP-024', familyId: 'neon-nuit', title: 'Néon Nuit 04', desc: 'Gason umber, glow cyan sibtil, techwear slim, sharp.' },
  { id: 'CUP-025', familyId: 'neon-nuit', title: 'Néon Nuit 05', desc: 'Androjin violet, chrome accents, asymmetrical cut, futuristic.' },
  { id: 'CUP-026', familyId: 'neon-nuit', title: 'Néon Nuit 06', desc: 'Fanm cocoa, neon coral liner, bodysuit gloss, daring.' },
  { id: 'CUP-027', familyId: 'neon-nuit', title: 'Néon Nuit 07', desc: 'Gason bronze, hoodie cropped, LED collar fin, edgy.' },
  { id: 'CUP-028', familyId: 'neon-nuit', title: 'Néon Nuit 08', desc: 'Fanm ivory-tan, silver highlights, metallic mini, spunky.' },
  { id: 'CUP-029', familyId: 'neon-nuit', title: 'Néon Nuit 09', desc: 'Gason ebony, magenta rim light, bomber satin, confident.' },
  { id: 'CUP-030', familyId: 'neon-nuit', title: 'Néon Nuit 10', desc: 'Fanm caramel, holographic straps, sleek ponytail, magnetic.' },

  // 4. Jardin d'Éden (CUP-031 – CUP-040)
  { id: 'CUP-031', familyId: 'jardin-deden', title: "Jardin d'Éden 01", desc: 'Fanm porcelain-warm, soft waves, wòb chiffon lavand, shy.' },
  { id: 'CUP-032', familyId: 'jardin-deden', title: "Jardin d'Éden 02", desc: 'Gason olive, messy curls, cardigan krèm, gentle.' },
  { id: 'CUP-033', familyId: 'jardin-deden', title: "Jardin d'Éden 03", desc: 'Fanm rose-beige, braided crown, lace camisole, tender.' },
  { id: 'CUP-034', familyId: 'jardin-deden', title: "Jardin d'Éden 04", desc: 'Gason tan, soft stubble, overshirt sage, warm.' },
  { id: 'CUP-035', familyId: 'jardin-deden', title: "Jardin d'Éden 05", desc: 'Androjin peach, shoulder bob, draped linen, dreamy.' },
  { id: 'CUP-036', familyId: 'jardin-deden', title: "Jardin d'Éden 06", desc: 'Fanm honey, flower clip minimal, pleated midi, sweet.' },
  { id: 'CUP-037', familyId: 'jardin-deden', title: "Jardin d'Éden 07", desc: 'Gason cocoa-light, long fringes, knit vest, poetic.' },
  { id: 'CUP-038', familyId: 'jardin-deden', title: "Jardin d'Éden 08", desc: 'Fanm amber, loose bun, off-shoulder silk, affectionate.' },
  { id: 'CUP-039', familyId: 'jardin-deden', title: "Jardin d'Éden 09", desc: 'Gason caramel, neat part, beige blazer, attentive.' },
  { id: 'CUP-040', familyId: 'jardin-deden', title: "Jardin d'Éden 10", desc: 'Fanm mocha, wispy bangs, pearl straps, devoted.' },

  // 5. Haute Couture (CUP-041 – CUP-050)
  { id: 'CUP-041', familyId: 'haute-couture', title: 'Haute Couture 01', desc: 'Fanm ebony, sculpted updo, wòb column lò, imperial.' },
  { id: 'CUP-042', familyId: 'haute-couture', title: 'Haute Couture 02', desc: 'Gason mahogany, double-breasted ivory, pocket square, commanding.' },
  { id: 'CUP-043', familyId: 'haute-couture', title: 'Haute Couture 03', desc: 'Fanm bronze, dramatic train, gold cuffs, untouchable.' },
  { id: 'CUP-044', familyId: 'haute-couture', title: 'Haute Couture 04', desc: 'Gason espresso, brocade collar, sharp jaw, aristocratic.' },
  { id: 'CUP-045', familyId: 'haute-couture', title: 'Haute Couture 05', desc: 'Androjin gold-tan, cape shoulder, architectural cut, iconic.' },
  { id: 'CUP-046', familyId: 'haute-couture', title: 'Haute Couture 06', desc: 'Fanm caramel, plunging velvet, chandelier earrings, radiant.' },
  { id: 'CUP-047', familyId: 'haute-couture', title: 'Haute Couture 07', desc: 'Gason onyx, tuxedo open-collar, watch gold, suave.' },
  { id: 'CUP-048', familyId: 'haute-couture', title: 'Haute Couture 08', desc: 'Fanm chestnut, feather trim, high slit, regal.' },
  { id: 'CUP-049', familyId: 'haute-couture', title: 'Haute Couture 09', desc: 'Gason cocoa, structured coat, confident smirk, elite.' },
  { id: 'CUP-050', familyId: 'haute-couture', title: 'Haute Couture 10', desc: 'Fanm amber, sculpted bodice, crown hairpin, sovereign.' },

  // 6. Côte Sauvage (CUP-051 – CUP-060)
  { id: 'CUP-051', familyId: 'cote-sauvage', title: 'Côte Sauvage 01', desc: 'Fanm sun-tan, beach waves, halter crochet luxury, free.' },
  { id: 'CUP-052', familyId: 'cote-sauvage', title: 'Côte Sauvage 02', desc: 'Gason bronze, salt hair, open guayabera moderne, bold.' },
  { id: 'CUP-053', familyId: 'cote-sauvage', title: 'Côte Sauvage 03', desc: 'Fanm caramel, high pony, ribbed set, witty.' },
  { id: 'CUP-054', familyId: 'cote-sauvage', title: 'Côte Sauvage 04', desc: 'Gason ebony, buzz cut, cargo tailored, adventurous.' },
  { id: 'CUP-055', familyId: 'cote-sauvage', title: 'Côte Sauvage 05', desc: 'Androjin olive-tan, bandana neck, cropped denim, playful.' },
  { id: 'CUP-056', familyId: 'cote-sauvage', title: 'Côte Sauvage 06', desc: 'Fanm mocha, freckles subtle, wrap top, spontaneous.' },
  { id: 'CUP-057', familyId: 'cote-sauvage', title: 'Côte Sauvage 07', desc: 'Gason mahogany, curls windswept, tank ribbed, charismatic.' },
  { id: 'CUP-058', familyId: 'cote-sauvage', title: 'Côte Sauvage 08', desc: 'Fanm honey, sun-kissed blush, sarong silk, flirty.' },
  { id: 'CUP-059', familyId: 'cote-sauvage', title: 'Côte Sauvage 09', desc: 'Gason cocoa, trimmed beard, oversized tee, laid-back.' },
  { id: 'CUP-060', familyId: 'cote-sauvage', title: 'Côte Sauvage 10', desc: 'Fanm amber, braided side, cutout knit, unapologetic.' },

  // 7. Minuit Rouge (CUP-061 – CUP-070)
  { id: 'CUP-061', familyId: 'minuit-rouge', title: 'Minuit Rouge 01', desc: 'Fanm crimson-lit ebony, crimson lips, satin scarlet, fiery.' },
  { id: 'CUP-062', familyId: 'minuit-rouge', title: 'Minuit Rouge 02', desc: 'Gason dark bronze, intense brow, burgundy shirt, jealous.' },
  { id: 'CUP-063', familyId: 'minuit-rouge', title: 'Minuit Rouge 03', desc: 'Fanm caramel, waist chain gold, ruby dress, passionate.' },
  { id: 'CUP-064', familyId: 'minuit-rouge', title: 'Minuit Rouge 04', desc: 'Gason espresso, leather collar, smoldering gaze, intense.' },
  { id: 'CUP-065', familyId: 'minuit-rouge', title: 'Minuit Rouge 05', desc: 'Androjin garnet, slick back, velvet wine, dramatic.' },
  { id: 'CUP-066', familyId: 'minuit-rouge', title: 'Minuit Rouge 06', desc: 'Fanm mocha, winged liner, strappy red, provocative.' },
  { id: 'CUP-067', familyId: 'minuit-rouge', title: 'Minuit Rouge 07', desc: 'Gason mahogany, scruff defined, open collar wine, possessive.' },
  { id: 'CUP-068', familyId: 'minuit-rouge', title: 'Minuit Rouge 08', desc: 'Fanm amber, long curls, draped crimson, intoxicating.' },
  { id: 'CUP-069', familyId: 'minuit-rouge', title: 'Minuit Rouge 09', desc: 'Gason onyx, sharp suit noir/red, unyielding, magnetic.' },
  { id: 'CUP-070', familyId: 'minuit-rouge', title: 'Minuit Rouge 10', desc: 'Fanm honey, rose accents, corset scarlet, irresistible.' },

  // 8. Cristal Nord (CUP-071 – CUP-080)
  { id: 'CUP-071', familyId: 'cristal-nord', title: 'Cristal Nord 01', desc: 'Fanm light olive, glass skin, ivory drape, serene.' },
  { id: 'CUP-072', familyId: 'cristal-nord', title: 'Cristal Nord 02', desc: 'Gason fair-warm, clean crop, stone coat, reserved.' },
  { id: 'CUP-073', familyId: 'cristal-nord', title: 'Cristal Nord 03', desc: 'Fanm sand, sleek low bun, oatmeal knit, composed.' },
  { id: 'CUP-074', familyId: 'cristal-nord', title: 'Cristal Nord 04', desc: 'Gason tan, minimal beard, slate crewneck, dry-wit.' },
  { id: 'CUP-075', familyId: 'cristal-nord', title: 'Cristal Nord 05', desc: 'Androjin cream-tan, icy highlight, boxy shirt, detached.' },
  { id: 'CUP-076', familyId: 'cristal-nord', title: 'Cristal Nord 06', desc: 'Fanm peach, translucent gloss, mist silk, subtle.' },
  { id: 'CUP-077', familyId: 'cristal-nord', title: 'Cristal Nord 07', desc: 'Gason beige-brown, soft wave, chalk blazer, calm.' },
  { id: 'CUP-078', familyId: 'cristal-nord', title: 'Cristal Nord 08', desc: 'Fanm honey, sharp collarbone, pearl studs, poised.' },
  { id: 'CUP-079', familyId: 'cristal-nord', title: 'Cristal Nord 09', desc: 'Gason olive, neat fade, charcoal mockneck, focused.' },
  { id: 'CUP-080', familyId: 'cristal-nord', title: 'Cristal Nord 10', desc: 'Fanm ivory-tan, long straight, silver drape, enigmatic.' },

  // 9. Bohème Lumière (CUP-081 – CUP-090)
  { id: 'CUP-081', familyId: 'boheme-lumiere', title: 'Bohème Lumière 01', desc: 'Fanm caramel, ink collar art, woven top, soulful.' },
  { id: 'CUP-082', familyId: 'boheme-lumiere', title: 'Bohème Lumière 02', desc: 'Gason bronze, shoulder locs, linen vest, artistic.' },
  { id: 'CUP-083', familyId: 'boheme-lumiere', title: 'Bohème Lumière 03', desc: 'Fanm ebony, gold leaf temple, embroidered set, expressive.' },
  { id: 'CUP-084', familyId: 'boheme-lumiere', title: 'Bohème Lumière 04', desc: 'Gason mahogany, round frames, terracotta shirt, thoughtful.' },
  { id: 'CUP-085', familyId: 'boheme-lumiere', title: 'Bohème Lumière 05', desc: 'Androjin tan, patchwork luxury, bangles, eclectic.' },
  { id: 'CUP-086', familyId: 'boheme-lumiere', title: 'Bohème Lumière 06', desc: 'Fanm mocha, soft braids, fringe silk, romantic.' },
  { id: 'CUP-087', familyId: 'boheme-lumiere', title: 'Bohème Lumière 07', desc: 'Gason cocoa, mustache fine, open knit, charmer.' },
  { id: 'CUP-088', familyId: 'boheme-lumiere', title: 'Bohème Lumière 08', desc: 'Fanm amber, wild curls, emerald drape, vivid.' },
  { id: 'CUP-089', familyId: 'boheme-lumiere', title: 'Bohème Lumière 09', desc: 'Gason olive, tousled hair, ochre jacket, bohemian.' },
  { id: 'CUP-090', familyId: 'boheme-lumiere', title: 'Bohème Lumière 10', desc: 'Fanm honey, anklet gold, sheer kimono, enchanting.' },

  // 10. Légende VIP (CUP-091 – CUP-100)
  { id: 'CUP-091', familyId: 'legende-vip', title: 'Légende VIP 01', desc: 'Fanm ebony gold-dust, halo hairpin, couture noir/or, mythic.' },
  { id: 'CUP-092', familyId: 'legende-vip', title: 'Légende VIP 02', desc: 'Gason mahogany aura, tailored obsidian, gold lapel, sovereign.' },
  { id: 'CUP-093', familyId: 'legende-vip', title: 'Légende VIP 03', desc: 'Fanm caramel luminous, liquid gold gown, mesmerizing.' },
  { id: 'CUP-094', familyId: 'legende-vip', title: 'Légende VIP 04', desc: 'Gason bronze command, royal cape short, unmatched.' },
  { id: 'CUP-095', familyId: 'legende-vip', title: 'Légende VIP 05', desc: 'Androjin celestial tan, iridescent armor silk, transcendent.' },
  { id: 'CUP-096', familyId: 'legende-vip', title: 'Légende VIP 06', desc: 'Fanm mocha velvet, diamond collar, crimson-gold, divine.' },
  { id: 'CUP-097', familyId: 'legende-vip', title: 'Légende VIP 07', desc: 'Gason espresso power, bespoke brocade, calm authority.' },
  { id: 'CUP-098', familyId: 'legende-vip', title: 'Légende VIP 08', desc: 'Fanm amber radiance, sculpted wings minimal, timeless.' },
  { id: 'CUP-099', familyId: 'legende-vip', title: 'Légende VIP 09', desc: 'Gason onyx eclipse, gold thread suit, legendary.' },
  { id: 'CUP-100', familyId: 'legende-vip', title: 'Légende VIP 10', desc: 'Fanm honey apotheosis, starlight veil, ultimate CUPIDON.' },
];

const BLURRED_ZONES = [
  'Zòn Pétion-Ville · ~1.8 km',
  'Zòn Labadee · ~3.4 km',
  'Zòn Jacmel · ~2.9 km',
  'Zòn Okap · ~4.2 km',
  'Zòn Miami Bay · ~2.1 km',
  'Zòn Monreyal · ~3.6 km',
  'Zòn Pari 8e · ~2.5 km',
  'Zòn Delmas · ~1.5 km',
  'Zòn Kenscoff · ~4.8 km',
  'Zòn Santo Domingo · ~3.1 km',
];

function inferGender(desc: string): GenderCode {
  if (desc.startsWith('Gason')) return 'M';
  if (desc.startsWith('Androjin')) return 'A';
  return 'F';
}

function inferSkinHex(desc: string): string {
  const lower = desc.toLowerCase();
  if (lower.includes('obsidian') || lower.includes('onyx') || lower.includes('noir')) return '#3B251E';
  if (lower.includes('ebony') || lower.includes('nwa fonse') || lower.includes('nwa satin')) return '#4A2C21';
  if (lower.includes('espresso') || lower.includes('charcoal') || lower.includes('garnet')) return '#573528';
  if (lower.includes('mahogany') || lower.includes('umber') || lower.includes('cocoa')) return '#6E4230';
  if (lower.includes('mocha') || lower.includes('chestnut') || lower.includes('indigo') || lower.includes('slate')) return '#7D4F3B';
  if (lower.includes('bronze') || lower.includes('violet')) return '#8F5B42';
  if (lower.includes('caramel') || lower.includes('amber')) return '#A87050';
  if (lower.includes('honey') || lower.includes('dore') || lower.includes('gold-tan') || lower.includes('sun-tan')) return '#BC855E';
  if (lower.includes('olive') || lower.includes('tan') || lower.includes('beige-brown')) return '#C49472';
  if (lower.includes('sand') || lower.includes('peach') || lower.includes('rose-beige')) return '#D7A88C';
  if (lower.includes('ivory') || lower.includes('cream') || lower.includes('porcelain') || lower.includes('fair')) return '#E3BBA3';
  return '#8A5A42';
}

function inferOutfitHex(desc: string, familyAccent: string): string {
  const lower = desc.toLowerCase();
  if (lower.includes('lò') || lower.includes('gold')) return '#C9962C';
  if (lower.includes('ivory') || lower.includes('krèm') || lower.includes('chalk') || lower.includes('sab')) return '#DDD3C2';
  if (lower.includes('scarlet') || lower.includes('crimson') || lower.includes('ruby') || lower.includes('red') || lower.includes('wouj')) return '#99152B';
  if (lower.includes('burgundy') || lower.includes('wine')) return '#5B1325';
  if (lower.includes('lavand') || lower.includes('violet')) return '#7A5FA8';
  if (lower.includes('vè') || lower.includes('sage') || lower.includes('emerald')) return '#24594B';
  if (lower.includes('terracotta') || lower.includes('ochre') || lower.includes('kouray')) return '#B45138';
  if (lower.includes('silver') || lower.includes('mist') || lower.includes('stone') || lower.includes('oatmeal')) return '#8E97A8';
  if (lower.includes('nwa') || lower.includes('noir') || lower.includes('obsidian') || lower.includes('velvet') || lower.includes('charcoal')) return '#16131F';
  if (lower.includes('iridescent') || lower.includes('holographic') || lower.includes('reflective') || lower.includes('gloss')) return '#2D1B46';
  return familyAccent;
}

function inferHairStyle(desc: string, gender: GenderCode): HairStyleType {
  const lower = desc.toLowerCase();
  if (lower.includes('locs') || lower.includes('dreadlocks')) return 'locs';
  if (lower.includes('braid') || lower.includes('knotless') || lower.includes('twists')) return 'braids';
  if (lower.includes('bob') || lower.includes('pixie') || lower.includes('asymmetrical')) return 'bob';
  if (lower.includes('updo') || lower.includes('bun') || lower.includes('crown')) return 'updo';
  if (lower.includes('twin-tails')) return 'twintails';
  if (lower.includes('pony')) return 'ponytail';
  if (lower.includes('fade') || lower.includes('buzz') || lower.includes('crop') || lower.includes('clean shave')) return 'fade';
  if (lower.includes('curl') || lower.includes('boukl') || lower.includes('coils')) return 'curls';
  if (lower.includes('dwat') || lower.includes('straight') || lower.includes('waterfall')) return 'long_straight';
  if (lower.includes('wave') || lower.includes('bangs') || lower.includes('tousled')) return 'waves';
  return gender === 'M' ? 'fade' : 'waves';
}

function inferOutfitType(desc: string, gender: GenderCode): OutfitType {
  const lower = desc.toLowerCase();
  if (lower.includes('cape') || lower.includes('wings') || lower.includes('veil')) return 'couture_cape';
  if (lower.includes('corset') || lower.includes('bodice')) return 'corset';
  if (lower.includes('wòb') || lower.includes('dress') || lower.includes('gown') || lower.includes('train') || lower.includes('midi')) return 'gown';
  if (lower.includes('blazer') || lower.includes('suit') || lower.includes('tuxedo') || lower.includes('double-breasted')) return 'blazer';
  if (lower.includes('coat') || lower.includes('trench') || lower.includes('manto')) return 'coat';
  if (lower.includes('jacket') || lower.includes('bomber') || lower.includes('hoodie') || lower.includes('techwear') || lower.includes('armor')) return 'cyber_jacket';
  if (lower.includes('drape') || lower.includes('kimono') || lower.includes('sarong') || lower.includes('wrap')) return 'drape';
  return gender === 'M' ? 'silk_shirt' : 'gown';
}

function familyTraits(familyId: string): {
  sensuel: number;
  jaloux: number;
  humour: number;
  timide: number;
} {
  switch (familyId) {
    case 'soleil-dor':
      return { sensuel: 82, jaloux: 45, humour: 78, timide: 18 };
    case 'velvet-noir':
      return { sensuel: 88, jaloux: 76, humour: 40, timide: 24 };
    case 'neon-nuit':
      return { sensuel: 70, jaloux: 48, humour: 86, timide: 15 };
    case 'jardin-deden':
      return { sensuel: 58, jaloux: 35, humour: 54, timide: 82 };
    case 'haute-couture':
      return { sensuel: 79, jaloux: 62, humour: 52, timide: 10 };
    case 'cote-sauvage':
      return { sensuel: 74, jaloux: 42, humour: 90, timide: 12 };
    case 'minuit-rouge':
      return { sensuel: 92, jaloux: 90, humour: 38, timide: 14 };
    case 'cristal-nord':
      return { sensuel: 52, jaloux: 30, humour: 64, timide: 48 };
    case 'boheme-lumiere':
      return { sensuel: 72, jaloux: 40, humour: 68, timide: 44 };
    case 'legende-vip':
      return { sensuel: 90, jaloux: 68, humour: 60, timide: 8 };
    default:
      return { sensuel: 70, jaloux: 50, humour: 65, timide: 30 };
  }
}

const BASE_AVATAR_CATALOG: AvatarSpec[] = RAW_CATALOG.map((entry, idx) => {
  const family = AVATAR_FAMILIES.find((f) => f.id === entry.familyId)!;
  const gender = inferGender(entry.desc);
  const base = familyTraits(entry.familyId);
  const num = idx + 1;
  const vibePart = entry.desc.split(',').pop()?.replace(/\.$/, '').trim() || family.subtitle;
  const lower = entry.desc.toLowerCase();

  const voiceId: AvatarSpec['voiceId'] =
    gender === 'M'
      ? num % 2 === 0
        ? 'Charon'
        : 'Fenrir'
      : gender === 'A'
        ? 'Puck'
        : num % 2 === 0
          ? 'Zephyr'
          : 'Kore';

  const statusMod = num % 7;
  const radarStatus: AvatarSpec['radarStatus'] =
    statusMod === 0 || statusMod === 3 ? 'autonomous' : statusMod === 5 ? 'private' : 'online';

  // Distribute pins gracefully on the 3D radar rings
  const goldenAngle = 2.399963229728653;
  const radarAngle = (idx * goldenAngle) % (Math.PI * 2);
  const radarRadius = 1.6 + ((idx * 17) % 100) / 100 * 6.4;

  return {
    id: entry.id,
    number: num,
    familyId: family.id,
    familyName: family.name,
    displayName: entry.title,
    gender,
    description: entry.desc,
    vibe: vibePart,
    skinHex: inferSkinHex(entry.desc),
    hairHex:
      lower.includes('silver') || lower.includes('icy')
        ? '#C5CDD8'
        : lower.includes('neon pink')
          ? '#FF3E8E'
          : lower.includes('gold')
            ? '#6A4726'
            : '#141016',
    outfitHex: inferOutfitHex(entry.desc, family.accentHex),
    accentHex: family.accentHex,
    rimHex: family.rimHex,
    hairStyle: inferHairStyle(entry.desc, gender),
    outfitType: inferOutfitType(entry.desc, gender),
    hasCrownOrHalo:
      Boolean(family.isVip) || lower.includes('crown') || lower.includes('halo'),
    hasVisor: lower.includes('visor') || lower.includes('neon') || lower.includes('led'),
    hasWings: lower.includes('wings') || entry.id === 'CUP-100',
    isVip: Boolean(family.isVip),
    voiceId,
    baseSensuel: Math.min(100, Math.max(0, base.sensuel + ((num * 7) % 15) - 7)),
    baseJaloux: Math.min(100, Math.max(0, base.jaloux + ((num * 11) % 15) - 7)),
    baseHumour: Math.min(100, Math.max(0, base.humour + ((num * 5) % 15) - 7)),
    baseTimide: Math.min(100, Math.max(0, base.timide + ((num * 13) % 15) - 7)),
    blurredZone: BLURRED_ZONES[idx % BLURRED_ZONES.length],
    radarAngle,
    radarRadius,
    radarStatus,
  };
});

export let AVATAR_CATALOG: AvatarSpec[] = BASE_AVATAR_CATALOG;

const HAIR_STYLES = new Set<AvatarSpec['hairStyle']>([
  'locs',
  'coils',
  'waves',
  'bob',
  'updo',
  'fade',
  'ponytail',
  'twintails',
  'braids',
  'long_straight',
  'curls',
]);
const OUTFIT_TYPES = new Set<AvatarSpec['outfitType']>([
  'gown',
  'blazer',
  'silk_shirt',
  'cyber_jacket',
  'corset',
  'coat',
  'drape',
  'couture_cape',
]);
const VOICE_IDS = new Set<AvatarSpec['voiceId']>(['Kore', 'Zephyr', 'Charon', 'Fenrir', 'Puck']);
const RADAR_STATUSES = new Set<AvatarSpec['radarStatus']>(['online', 'autonomous', 'private']);

export function isValidAvatarSpec(value: unknown, expectedId?: string): value is AvatarSpec {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const avatar = value as Record<string, unknown>;
  const allowedKeys = new Set([
    'id',
    'number',
    'familyId',
    'familyName',
    'displayName',
    'gender',
    'description',
    'vibe',
    'skinHex',
    'hairHex',
    'outfitHex',
    'accentHex',
    'rimHex',
    'hairStyle',
    'outfitType',
    'hasCrownOrHalo',
    'hasVisor',
    'hasWings',
    'isVip',
    'modelUrl',
    'voiceId',
    'baseSensuel',
    'baseJaloux',
    'baseHumour',
    'baseTimide',
    'blurredZone',
    'radarAngle',
    'radarRadius',
    'radarStatus',
  ]);
  if (Object.keys(avatar).some((key) => !allowedKeys.has(key))) return false;
  const validHex = (field: unknown) =>
    typeof field === 'string' && /^#[\da-f]{6}$/i.test(field);
  const validText = (field: unknown, maxLength: number) =>
    typeof field === 'string' && field.trim().length > 0 && field.length <= maxLength;
  const id = typeof avatar.id === 'string' ? avatar.id : '';

  return (
    /^CUP-(0[0-9]{2}|100)$/.test(id) &&
    (!expectedId || id === expectedId) &&
    avatar.number === Number(id.slice(4)) &&
    validText(avatar.familyId, 40) &&
    validText(avatar.familyName, 80) &&
    validText(avatar.displayName, 80) &&
    (avatar.gender === 'F' || avatar.gender === 'M' || avatar.gender === 'A') &&
    validText(avatar.description, 1000) &&
    validText(avatar.vibe, 120) &&
    validHex(avatar.skinHex) &&
    validHex(avatar.hairHex) &&
    validHex(avatar.outfitHex) &&
    validHex(avatar.accentHex) &&
    validHex(avatar.rimHex) &&
    typeof avatar.hairStyle === 'string' &&
    HAIR_STYLES.has(avatar.hairStyle as AvatarSpec['hairStyle']) &&
    typeof avatar.outfitType === 'string' &&
    OUTFIT_TYPES.has(avatar.outfitType as AvatarSpec['outfitType']) &&
    typeof avatar.hasCrownOrHalo === 'boolean' &&
    typeof avatar.hasVisor === 'boolean' &&
    typeof avatar.hasWings === 'boolean' &&
    typeof avatar.isVip === 'boolean' &&
    (avatar.modelUrl === undefined ||
      (typeof avatar.modelUrl === 'string' &&
        avatar.modelUrl.length <= 2048 &&
        /^https:\/\//i.test(avatar.modelUrl))) &&
    typeof avatar.voiceId === 'string' &&
    VOICE_IDS.has(avatar.voiceId as AvatarSpec['voiceId']) &&
    ['baseSensuel', 'baseJaloux', 'baseHumour', 'baseTimide'].every(
      (key) => typeof avatar[key] === 'number' && Number.isFinite(avatar[key]) && Number(avatar[key]) >= 0 && Number(avatar[key]) <= 100,
    ) &&
    validText(avatar.blurredZone, 80) &&
    typeof avatar.radarAngle === 'number' &&
    Number.isFinite(avatar.radarAngle) &&
    avatar.radarAngle >= 0 &&
    avatar.radarAngle <= Math.PI * 2 &&
    typeof avatar.radarRadius === 'number' &&
    Number.isFinite(avatar.radarRadius) &&
    avatar.radarRadius >= 0 &&
    avatar.radarRadius <= 10 &&
    typeof avatar.radarStatus === 'string' &&
    RADAR_STATUSES.has(avatar.radarStatus as AvatarSpec['radarStatus'])
  );
}

export function applyAvatarCatalogOverrides(overrides: unknown): void {
  if (!Array.isArray(overrides)) {
    AVATAR_CATALOG = BASE_AVATAR_CATALOG;
    return;
  }
  const validOverrides = new Map<string, AvatarSpec>();
  overrides.forEach((value) => {
    if (isValidAvatarSpec(value)) validOverrides.set(value.id, value);
  });
  AVATAR_CATALOG = BASE_AVATAR_CATALOG.map((avatar) =>
    validOverrides.get(avatar.id) ?? avatar,
  );
}

export function getAvatarById(id: string): AvatarSpec {
  return AVATAR_CATALOG.find((a) => a.id === id) || AVATAR_CATALOG[0];
}

export function getAvatarPersonality(avatar: AvatarSpec) {
  return {
    sensuel: avatar.baseSensuel,
    jaloux: avatar.baseJaloux,
    humour: avatar.baseHumour,
    timide: avatar.baseTimide,
    communicationStyle: `Kreyòl Ayisyen · ${avatar.familyName}`.slice(0, 60),
    boundaries: 'Respè, konsantman, sekirite ak vi prive total.',
  };
}

export function getFamilyById(id: string): AvatarFamily {
  return AVATAR_FAMILIES.find((f) => f.id === id) || AVATAR_FAMILIES[0];
}
