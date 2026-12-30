#!/bin/zsh
# Régénère tous les GLB de public/models, un modèle à la fois.
#   ./build_all.sh                    tout, qualité finale, avec aperçus et contrôle
#   ./build_all.sh --fast             cuisson brouillon (textures au quart)
#   ./build_all.sh w_epee n_lise      seulement ces modèles
set -e
cd "${0:A:h}"
export FOURNEAU_TMP="${FOURNEAU_TMP:-$(mktemp -d)}"
fast=()
ids=()
for a in "$@"; do
  if [[ "$a" == "--fast" ]]; then fast=(--fast); else ids+=("$a"); fi
done
if (( ! ${#ids} )); then
  ids=(w_epee w_bouclier fps_arms f_piocheur f_rodeur f_arbaletrier f_fouisseur f_bouclier f_lanterne f_enclume f_sonneur f_fondeuse
       d_brenna d_oric d_sifa d_ilse
       w_marteau w_arc w_fleche w_dague w_javelot w_lance w_grappin w_maillon n_maud n_anselin n_lise n_tobin n_hughes n_thecle n_odile n_bremond n_aubin n_mathurin n_blaise
       p_enclume p_coffre p_brasero p_soufflet p_tonneau p_charrette p_mannequin p_scorie p_miche p_terrier p_bloc p_coulee
       p_gradin p_banniere p_gong p_ratelier p_etal p_aieule p_poche p_memorial p_cairn p_lanterne p_ruban p_wagonnet p_glas p_traineau p_seau p_seau_plein p_pot_braises p_feu_guet p_chantier p_moule p_tambour p_jalon p_nid p_fournee
       p_bourse p_trappe p_cloche p_ferraille p_cuir p_resine p_sac
       p_boussole p_cle p_cheval p_medaille p_poincon p_rouleau p_masque
       p_role p_fer p_fleche p_croc p_lettre p_pioche p_visage p_lampe_mine p_lampe_guet p_besace p_longe p_clarine p_tronc p_pas p_chiffon p_conseil p_caillou
       a_chien a_corbeau a_corbeau_vol
       e_plaque e_fers e_hotte e_fanion
       m_bande m_ruban m_bracelet m_braise m_virole)
fi
for m in "${ids[@]}"; do
  # Modèle annoncé mais pas encore écrit : le jeu en montre une forme de remplacement.
  if [[ ! -f "models/$m.py" ]]; then echo "== $m : pas encore de source, passé"; continue; fi
  echo "== $m"
  frames=()
  case $m in
    f_*) frames=(--frames "Walk:.25;Attack_A:.3,.5;Attack_B:.5;Death:1") ;;
    n_*) frames=(--frames "Talk:.3;Walk:0,.25,.5,.75") ;;
    a_chien) frames=(--frames "Walk:0,.25,.5,.75;Run:0,.25,.5,.75;Dig:0,.5;Sit:0;Lie:0") ;;
    a_corbeau) frames=(--frames "Peck:.22") ;;
    a_corbeau_vol) frames=(--frames "Fly:.25,.75") ;;
    d_*) frames=(--frames "Walk:.25;Swing_Left:.32,.47;Guard_Up:0;Death:1") ;;
    fps_arms) frames=(--frames "Swing_Left:.3,.5;Block:.5;Bow_Draw:1" --fps --r w_epee --l w_bouclier) ;;
    p_soufflet) frames=(--frames "Souffle:.5") ;;
    p_trappe) frames=(--frames "Rabat:0,.5,1") ;;
    p_gong|p_cloche) frames=(--frames "Frappe:.1,.15") ;;
  esac
  ./run.sh "$m" "${fast[@]}" -- "${frames[@]}"
done
