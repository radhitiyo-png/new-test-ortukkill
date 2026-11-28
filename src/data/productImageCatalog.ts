import alexisBlackcurrantImg from '../assets/images/alexis_blackcurrant_bottle_1795624412128.jpg';
import alexisLycheeImg from '../assets/images/alexis_lychee_bottle_1795624413426.jpg';
import anggurApiImg from '../assets/images/anggur_api_bottle_1795624416396.jpg';
import anggurApiBlackcurrantImg from '../assets/images/anggur_api_blackcurrant_1795624415257.jpg';
import anggurKetanHitamImg from '../assets/images/anggur_ketan_hitam_1795624417306.jpg';
import anggurKolesomKuningImg from '../assets/images/anggur_kolesom_kuning_1795624419435.jpg';
import anggurPutihImg from '../assets/images/anggur_putih_bottle_1795624419849.jpg';
import arakBaliHitamImg from '../assets/images/arak_bali_hitam_1795624419782.jpg';
import atlasLycheeImg from '../assets/images/atlas_anggur_lychee_1795624421064.jpg';
import atlasPeachImg from '../assets/images/atlas_anggur_peach_1795624422235.jpg';
import atlasRambutanImg from '../assets/images/atlas_anggur_rambutan_1795624424978.jpg';
import atlasRosePinkImg from '../assets/images/atlas_rose_pink_1795624425713.jpg';
import atlasStrawberryImg from '../assets/images/atlas_anggur_strawberry_1795624426412.jpg';
import bintangPilsenerImg from '../assets/images/bintang_pilsener_bottle_1795624445802.jpg';
import drumWhiskyRedImg from '../assets/images/drum_whisky_red_1795624445306.jpg';
import friendshipBlackteaImg from '../assets/images/friendship_blacktea_bottle_1795624447575.jpg';
import icelandBesarOriImg from '../assets/images/iceland_besar_ori_1795624508380.jpg';
import icelandSedangRasaImg from '../assets/images/iceland_sedang_rasa_1795624450499.jpg';
import icelandTowerOriImg from '../assets/images/iceland_tower_ori_1795624508241.jpg';
import icelandBerryLemonadeImg from '../assets/images/iceland_berry_lemonade_1795624508650.jpg';
import icelandBlueLagoonImg from '../assets/images/iceland_blue_lagoon_1795624508793.jpg';
import icelandEspressoMartiniImg from '../assets/images/iceland_espresso_martini_1795624507965.jpg';
import icelandLongIslandImg from '../assets/images/iceland_long_island_1795624509614.jpg';
import icelandLycheeMartiniImg from '../assets/images/iceland_lychee_martini_1795624506805.jpg';
import intisariGinsengImg from '../assets/images/intisari_anggur_ginseng_1795624509317.jpg';
import kawakawaHijauImg from '../assets/images/kawakawa_anggur_hijau_1795624540817.jpg';
import kawakawaBlackcurrantImg from '../assets/images/kawakawa_blackcurrant_bottle_1795624542843.jpg';
import mcdonaldVodkamixImg from '../assets/images/mcdonald_vodkamix_bottle_1795624542679.jpg';
import newportIcedTeaImg from '../assets/images/newport_iced_tea_1795624544500.jpg';
import newportRevolutionImg from '../assets/images/newport_revolution_fruit_1795624546117.jpg';
import prostAlsterLemonImg from '../assets/images/prost_alster_lemon_1795624546116.jpg';
import prostAlsterLycheeImg from '../assets/images/prost_alster_lychee_1795624547550.jpg';
import prostLagerImg from '../assets/images/prost_lager_bottle_1795624549525.jpg';
import singarajaBeerImg from '../assets/images/singaraja_beer_bottle_1795624552177.jpg';
import singarajaArakImg from '../assets/images/singaraja_arak_bottle_1795624550694.jpg';
import singarajaJerukMaduImg from '../assets/images/singaraja_jeruk_madu_1795624552969.jpg';
import singarajaKalengImg from '../assets/images/singaraja_kaleng_can_1795624554062.jpg';

/**
 * Default studio product images (centered bottle/can on pure white background)
 * mapped 1-to-1 by uppercase SKU. Staff uploads in Staff Portal override these automatically.
 */
export const DEFAULT_PRODUCT_IMAGES: Record<string, string> = {
  'AB-A-080': alexisBlackcurrantImg,
  'AL-A-083': alexisLycheeImg,
  'AA-OT-018': anggurApiImg,
  'AABC-OT-077': anggurApiBlackcurrantImg,
  'AKH-OT-020': anggurKetanHitamImg,
  'AKKT-OT-007': anggurKolesomKuningImg,
  'AP-OT-010': anggurPutihImg,
  'ARBAL-001': arakBaliHitamImg,
  'AAL-OT-014': atlasLycheeImg,
  'AAP-OT-016': atlasPeachImg,
  'AAR-OT-113': atlasRambutanImg,
  'AARP-OT-015': atlasRosePinkImg,
  'AAS-OT-017': atlasStrawberryImg,
  'BP-B-142': bintangPilsenerImg,
  'DWR2-OT-088': drumWhiskyRedImg,
  'FB-F-084': friendshipBlackteaImg,
  'IB5-OT-038': icelandBesarOriImg,
  'IS3R-OT-041': icelandSedangRasaImg,
  'ITO7-OT-132': icelandTowerOriImg,
  'IVM-BL-091': icelandBerryLemonadeImg,
  'IVM-BLG-092': icelandBlueLagoonImg,
  'IVM-EM-093': icelandEspressoMartiniImg,
  'IVM-LI-095': icelandLongIslandImg,
  'IVM-LM-096': icelandLycheeMartiniImg,
  'IAG-OT-134': intisariGinsengImg,
  'KKAH-KK-078': kawakawaHijauImg,
  'KKB-KK-147': kawakawaBlackcurrantImg,
  'MDV-MD-081': mcdonaldVodkamixImg,
  'NPIT-OT-055': newportIcedTeaImg,
  'NRMF-OT-100': newportRevolutionImg,
  'PALM-OT-116': prostAlsterLemonImg,
  'PAL-OT-082': prostAlsterLycheeImg,
  'PL-OT-059': prostLagerImg,
  'S-OT-057': singarajaBeerImg,
  'SA-OT-064': singarajaArakImg,
  'SAJM-OT-131': singarajaJerukMaduImg,
  'SK5-OT-129': singarajaKalengImg,
};

export function getDefaultProductImage(sku?: string): string | undefined {
  if (!sku) return undefined;
  return DEFAULT_PRODUCT_IMAGES[sku.trim().toUpperCase()];
}
