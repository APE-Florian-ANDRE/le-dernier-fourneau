/** Lexique anglais complet : le tronc commun, puis un fichier par lieu ou par sujet. Une phrase n'est écrite que dans un seul d'entre eux. */
import base from './en.json';
import chemin from './en/chemin.json';
import rencontres from './en/rencontres.json';
import neige from './en/neige.json';
import sape from './en/sape.json';
import fonte from './en/fonte.json';
import cloche from './en/cloche.json';
import film from './en/film.json';
import voisins from './en/voisins.json';
import butin from './en/butin.json';
import aventure from './en/aventure.json';
import fondeuse from './en/fondeuse.json';
import veillee from './en/veillee.json';

export const PARTS: Readonly<Record<string, Record<string, string>>> = { en: base, chemin, rencontres, neige, sape, fonte, cloche, film, voisins, butin, aventure, fondeuse, veillee };
export default Object.assign({}, ...Object.values(PARTS)) as Record<string, string>;
