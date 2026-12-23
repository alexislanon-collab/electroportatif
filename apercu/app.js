(function(){
"use strict";
/* =====================================================================
   Inventaire matériel — une page, plusieurs sections.
   Chaque section a un « type » qui décrit ses colonnes, son état,
   ses filtres et son export PDF.
   ===================================================================== */

var RESULTS=[["Conforme","ok"],["Réformé","off"],["Réforme définitive","off"],["À faire réparer","warn"],["À envoyer au SERECT","out"],["Non présenté","warn"],["Prêt de matériel","out"],["Chargé dans le camion","out"],["-","none"]];
var RTONE={};RESULTS.forEach(function(r){RTONE[r[0]]=r[1];});

var TYPES={
 outil:{
  title:["marque","ref"],fallback:"designation",group:"designation",ok:"dispo",
  fields:[
   {k:"designation",l:"Désignation",dl:1,req:1,full:1},
   {k:"marque",l:"Marque",dl:1},
   {k:"ref",l:"Référence",mono:1},
   {k:"energie",l:"Énergie / caractéristique",dl:1,meta:1},
   {k:"nb",l:"Quantité",t:"num",def:1},
   {k:"annee",l:"Année",meta:1,ph:"06/2024"},
   {k:"serie",l:"N° de série",mono:1,meta:"N°"},
   {k:"statut",l:"État",t:"status"},
   {k:"localisation",l:"Lieu de rangement",dl:1,loc:1},
   {k:"commentaire",l:"Commentaire",t:"area",full:1}
  ],
  status:{key:"statut",opts:[["dispo","Disponible","ok"],["sorti","Sorti","out"],["verifier","À vérifier","warn"],["introuvable","Introuvable","bad"],["hs","Réformé HS","off"]],def:"dispo"},
  inv:{found:"dispo",missing:"verifier",from:["dispo"],reset:["verifier","introuvable","sorti"]},
  filters:[{k:"localisation",l:"Tous les lieux",empty:"Lieu non renseigné"}],
  pieces:"nb",
  pdf:[["marque","Marque",24],["ref","Référence",36],["energie","Énergie",20],["serie","N° de série",28],["annee","Année",16],["nb","Qté",10],["$status","État",22],["localisation","Lieu",28],["$com","Commentaire",0]]
 },
 mainta:{
  title:["description"],group:"description",groupFn:function(i){var d=String(i.description||"").replace(/\s*(nom\s*)?:.*$/i,"").trim();return d?norm(d).toUpperCase():"SANS DESCRIPTION";},ok:"conformes",
  fields:[
   {k:"description",l:"Description",req:1,full:1,dl:1},
   {k:"ft",l:"FT",dl:1,meta:1},
   {k:"icb",l:"N° ICB (EALICO)",mono:1,meta:"ICB"},
   {k:"cesar",l:"Code CESAR",meta:"CESAR"},
   {k:"serie",l:"N° de série",meta:"N°"},
   {k:"date_cr",l:"Date CR interne",meta:"CR"},
   {k:"ctrl",l:"Type de contrôle",t:"flags",full:1,opts:[["labo","Labo"],["ldv","Pers. qualifiée (LDV)"],["apave","APAVE"],["visuel","Examen visuel"],["metro","Labo métrologie"]]},
   {k:"res",l:"Retour labo",t:"results",full:1},
   {k:"commentaire",l:"Commentaire",t:"area",full:1}
  ],
  status:{fromResults:1,opts:RESULTS.map(function(r){return [r[0],r[0],r[1]];}).concat([["","Pas de résultat","none"]])},
  filters:[{k:"ft",l:"Toutes les FT",empty:"Sans FT",sort:"natural"},{k:"ctrl",l:"Tous les contrôles",flags:1},{results:1}],
  pdf:[["icb","ICB",23],["description","Description",58],["ft","FT",11],["cesar","CESAR",11],["$flags","Contrôle",17],["$years","",0],["$com","Commentaire",0]]
 },
 cordes:{
  title:["designation"],group:"designation",ok:"en service / en stock",
  fields:[
   {k:"designation",l:"Type de matériel",req:1,full:1,dl:1},
   {k:"icb",l:"N° DIA / ICB",mono:1,meta:"ICB"},
   {k:"categorie",l:"Catégorie",dl:1},
   {k:"ft",l:"N° FT",dl:1,meta:1},
   {k:"longueur",l:"Longueur (m)",meta:"L",unit:" m"},
   {k:"diametre",l:"Diamètre (mm)",meta:"Ø",unit:" mm"},
   {k:"couleur",l:"Couleur",dl:1,meta:1},
   {k:"nb",l:"Quantité"},
   {k:"mise_service",l:"Mise en service",meta:"MES"},
   {k:"fabrication",l:"Date de fabrication",meta:"Fab."},
   {k:"mainta",l:"MAINTA"},
   {k:"cesar",l:"Code CESAR",meta:"CESAR"},
   {k:"etat",l:"En stock / en service",t:"status"},
   {k:"res",l:"Contrôle réglementaire",t:"results",full:1},
   {k:"commentaire",l:"Commentaire",t:"area",full:1}
  ],
  status:{key:"etat",opts:[["En service","En service","ok"],["En stock","En stock","ok"],["À commander","À commander","warn"],["Réformé","Réformé","off"],["À supprimer","À supprimer","off"],["","Non renseigné","none"]],def:"En stock"},
  life:function(i){
   if(i.etat==="Réformé"||i.etat==="À supprimer")return null;
   var svc=i.etat==="En service",base=parseD(svc?i.mise_service:i.fabrication);
   if(!base)return {tone:"warn",k:"manq",txt:"Date "+(svc?"de mise en service":"de fabrication")+" manquante",rule:svc?"En service : 2 ans après la mise en service":"En stock : 5 ans après la fabrication"};
   var end=addM(base,svc?24:60),days=(end-new Date())/864e5,lab=String(end.getMonth()+1).padStart(2,"0")+"/"+end.getFullYear();
   var rule=svc?"En service : 2 ans après la mise en service ("+i.mise_service+")":"En stock : 5 ans après la fabrication ("+i.fabrication+")";
   if(days<0)return {tone:"bad",k:"perimee",txt:"Périmée depuis "+lab,lab:lab,rule:rule};
   if(days<183)return {tone:"warn",k:"bientot",txt:"Fin de vie "+lab,lab:lab,rule:rule};
   return {tone:"ok",k:"ok",txt:"Fin de vie "+lab,lab:lab,rule:rule};
  },
  autoCmd:function(i){var L=TYPES.cordes.life(i);if(!L)return "";if(L.k==="perimee")return "Corde périmée ("+L.lab+")";if(L.k==="bientot")return "Fin de vie "+L.lab;return "";},
  filters:[{life:1},{k:"ft",l:"Toutes les FT",empty:"Sans FT",sort:"natural"},{k:"categorie",l:"Toutes catégories"},{results:1}],
  pdf:[["designation","Type de matériel",48],["icb","ICB",24],["ft","FT",13],["longueur","Long.",11],["diametre","Ø",8],["couleur","Couleur",18],["mise_service","Mise en serv.",17],["fabrication","Fabric.",14],["$status","État",18],["$life","Fin de vie",24],["$years","",0],["$com","Commentaire",0]]
 },
 levage:{
  title:["description","carac"],group:"description",ok:"conformes",
  fields:[
   {k:"description",l:"Description",req:1,full:1,dl:1},
   {k:"carac",l:"Caractéristique (CMU, longueur…)"},
   {k:"icb",l:"N° ICB (EALICO)",mono:1,meta:"ICB"},
   {k:"serie",l:"N° de série",meta:"N°"},
   {k:"cesar",l:"Code CESAR",meta:"CESAR"},
   {k:"date_ctrl",l:"Date de contrôle",meta:"Contrôle"},
   {k:"cree",l:"Créé le"},
   {k:"ctrl",l:"Type de contrôle",t:"flags",full:1,opts:[["volontaire","Contrôle volontaire"],["apave","APAVE"]]},
   {k:"res_vol",l:"Résultat contrôle volontaire",t:"choice",opts:RESULTS.map(function(r){return r[0];}),meta:"Volontaire"},
   {k:"statut",l:"Statut du matériel",t:"status"},
   {k:"commentaire",l:"Commentaire",t:"area",full:1}
  ],
  status:{key:"statut",opts:[["Conforme","Conforme","ok"],["À recontrôler","À recontrôler","warn"],["À réformer","À réformer","warn"],["À réparer","À réparer","warn"],["Manquant","Manquant","bad"],["Réformé","Réformé","off"],["Prêt de matériel","Prêt de matériel","out"],["","Non renseigné","none"]],def:""},
  revalid:{months:6,ok:["Conforme"]},
  filters:[{k:"ctrl",l:"Tous les contrôles",flags:1}],
  pdf:[["icb","ICB",30],["description","Description",62],["carac","Caract.",24],["serie","N° série",22],["cesar","CESAR",14],["date_ctrl","Date contrôle",20],["$flags","Contrôle",26],["$status","Statut",22],["$com","Commentaire",0]]
 },
 dstmconso:{
  title:["designation"],group:"famille",groupSort:"first",ok:"dispo",
  fields:[
   {k:"designation",l:"Désignation",req:1,full:1,dl:1},
   {k:"famille",l:"Famille",dl:1},
   {k:"marque",l:"Marque",dl:1,meta:1},
   {k:"ref",l:"Référence",mono:1,meta:"Réf."},
   {k:"icb",l:"N° ICB (EALICO)",mono:1,meta:"ICB"},
   {k:"serie",l:"N° de série",mono:1,meta:"N°"},
   {k:"tonnage",l:"Tonnage (CRA / CMU)",meta:1},
   {k:"cable",l:"Type de câble",meta:"Câble"},
   {k:"diametre",l:"Plage de diamètre (mm)",meta:"Ø"},
   {k:"longueur",l:"Longueur (m)",meta:"L",unit:" m"},
   {k:"nb",l:"Quantité",t:"num",def:1},
   {k:"statut",l:"État",t:"status"},
   {k:"commentaire",l:"Commentaire",t:"area",full:1}
  ],
  status:{key:"statut",opts:[["dispo","Disponible","ok"],["verifier","À vérifier","warn"],["introuvable","Introuvable","bad"],["hs","Réformé HS","off"]],def:"dispo"},
  inv:{found:"dispo",missing:"verifier",from:["dispo"],reset:["verifier","introuvable"]},
  filters:[{k:"famille",l:"Toutes les familles"},{k:"marque",l:"Toutes les marques"}],
  pieces:"nb",
  pdf:[["famille","Famille",24],["designation","Désignation",48],["marque","Marque",22],["ref","Référence",22],["tonnage","Tonnage",22],["nb","Qté",10],["$status","État",22],["$com","Commentaire",0]]
 },
 conso:{
  title:["designation"],group:"groupe",groupSort:"first",ok:"en stock",
  fields:[
   {k:"designation",l:"Article",req:1,full:1},
   {k:"groupe",l:"Famille",dl:1},
   {k:"qte",l:"Quantité en stock",ph:"Nombre ou « stock plein »"},
   {k:"mini",l:"Stock minimum",t:"num",ph:"Ex. : 5"},
   {k:"taille",l:"Taille",meta:"Taille"},
   {k:"ft",l:"N° FT",meta:1},
   {k:"commentaire",l:"Commentaire",t:"area",full:1}
  ],
  status:{derived:function(i){var q=i.qte;if(q===""||q==null)return "Non compté";var n=Number(q);if(isNaN(n))return "En stock";if(n<=0)return "Rupture";if(i.mini!==""&&i.mini!=null&&n<Number(i.mini))return "Stock bas";return "En stock";},
   opts:[["En stock","En stock","ok"],["Stock bas","Stock bas","warn"],["Rupture","Rupture","bad"],["Non compté","Non compté","none"]]},
  autoCmd:function(i,st){return st==="Rupture"?"Rupture de stock":st==="Stock bas"?"Stock bas (mini "+i.mini+")":"";},
  qty:function(i){return i.qte===""?"":String(i.qte);},
  pdf:[["designation","Article",70],["taille","Taille",30],["qte","Quantité",22],["mini","Mini",14],["$status","État",22],["$com","Commentaire",0]]
 },
 camion:{
  title:["designation"],group:"groupe",groupSort:"first",ok:"complets",
  fields:[
   {k:"designation",l:"Désignation / taille",req:1,full:1},
   {k:"groupe",l:"Famille",dl:1},
   {k:"qte_init",l:"Quantité prévue",t:"num"},
   {k:"qte",l:"Quantité présente",t:"num"},
   {k:"ref_facom",l:"Référence FACOM",mono:1,meta:"FACOM"},
   {k:"ref_dc",l:"Réf. Descours & Cabaud",meta:"D&C"},
   {k:"lien",l:"Lien fiche produit",t:"url",full:1},
   {k:"commentaire",l:"Commentaire",t:"area",full:1}
  ],
  status:{derived:function(i){if(i.qte_init===""||i.qte_init==null)return "Sans quantité";if(i.qte===""||i.qte==null)return "Non compté";return Number(i.qte)>=Number(i.qte_init)?"Complet":"Manquant";},
   opts:[["Complet","Complet","ok"],["Manquant","Manquant","bad"],["Non compté","Non compté","warn"],["Sans quantité","Sans quantité","none"]]},
  autoCmd:function(i,st){return st==="Manquant"?"Manque "+(Number(i.qte_init)-Number(i.qte)):"";},
  qty:function(i){return (i.qte===""?"?":i.qte)+(i.qte_init!==""?" / "+i.qte_init:"");},
  pieces:"qte_init",
  pdf:[["designation","Désignation",48],["qte_init","Prévu",14],["qte","Présent",14],["$miss","Manque",14],["ref_facom","Réf. FACOM",30],["ref_dc","Réf. D&C",34],["$status","État",22],["$com","Commentaire",0]]
 },
 conteneur:{
  title:["designation"],group:"designation",groupSort:"natural",ok:"complets",
  groupFn:function(i){var de=String(i.designation||"");return (/strope/i.test(de)&&i.cmu)?("Estropes · CMU "+i.cmu):(de||"Divers");},
  fields:[
   {k:"designation",l:"Désignation",req:1,full:1,dl:1},
   {k:"cmu",l:"CMU",meta:"CMU"},
   {k:"longueur",l:"Longueur"},
   {k:"diametre",l:"Diamètre (mm)",unit:" mm"},
   {k:"icb",l:"N° ICB (EALICO)",mono:1,meta:"ICB"},
   {k:"qte_init",l:"Quantité prévue",t:"num",def:1},
   {k:"qte",l:"Quantité présente",t:"num"},
   {k:"ref",l:"Référence / devis"},
   {k:"commentaire",l:"Commentaire",t:"area",full:1}
  ],
  status:{derived:function(i){if(i.qte_init===""||i.qte_init==null)return "À compléter";if(i.qte===""||i.qte==null)return "Non compté";return Number(i.qte)>=Number(i.qte_init)?"Complet":"Manquant";},
   opts:[["Complet","Complet","ok"],["Manquant","Manquant","bad"],["Non compté","Non compté","warn"],["À compléter","Quantité à compléter","none"]]},
  autoCmd:function(i,st){return st==="Manquant"?"Manque "+(Number(i.qte_init)-Number(i.qte)):"";},
  qty:function(i){if(i.qte_init===1)return "";return (i.qte===""?"?":i.qte)+(i.qte_init!==""?" / "+i.qte_init:"");},
  pieces:"qte_init",invQty:1,
  filters:[{missing:"icb",l:"Tous les ICB",lm:"ICB à saisir"}],
  pdf:[["designation","Désignation",62],["icb","ICB",28],["cmu","CMU",16],["qte_init","Prévu",13],["qte","Présent",13],["$miss","Manque",13],["$status","État",24],["$com","Commentaire",0]]
 },
 upk:{
  title:["designation"],group:"cable",groupEmpty:"Sans réf. câble",groupSort:"natural",ok:"conformes",
  fields:[
   {k:"designation",l:"Désignation (mâchoire / fourreau)",req:1,full:1,dl:1},
   {k:"cable",l:"Référence câble",dl:1,meta:1},
   {k:"icb",l:"N° ICB (EALICO / MAINTA)",mono:1,meta:"ICB"},
   {k:"frappe",l:"Référence frappée sur l'outil",mono:1,meta:"Frappé"},
   {k:"cesar",l:"Code CESAR",meta:"CESAR"},
   {k:"date_ctrl",l:"Date du dernier contrôle",meta:"Contrôle"},
   {k:"statut",l:"Conformité",t:"status"},
   {k:"commentaire",l:"Observations",t:"area",full:1},
   {k:"history",l:"Historique des contrôles",t:"history",full:1}
  ],
  status:{key:"statut",opts:[["Conforme","Conforme","ok"],["À recontrôler","À recontrôler","warn"],["Non conforme","Non conforme","bad"],["À contrôler","À contrôler","warn"],["Non présenté","Non présenté","warn"],["Détruit","Détruit","off"],["","Non renseigné","none"]],def:"À contrôler"},
  revalid:{months:12,ok:["Conforme"]},
  filters:[{k:"cable",l:"Toutes les réf. câble",sort:"natural"},{missing:"icb",l:"Tous les ICB",lm:"ICB à saisir"}],
  pdf:[["designation","Désignation",34],["cable","Réf. câble",24],["icb","ICB",28],["frappe","Frappé",18],["cesar","CESAR",12],["date_ctrl","Contrôle",18],["$status","Conformité",24],["$com","Observations",0]]
 },
 dotation:{
  title:["agent"],group:null,groupLabel:"Agents",noInventory:1,ok:"",
  fields:[
   {k:"agent",l:"Agent",req:1,full:1},
   {k:"chaussette",l:"Pointure chaussette",meta:"Chaussette"},
   {k:"chaussure",l:"Pointure chaussure",meta:"Chaussure"},
   {k:"combi",l:"Combi : taille de l'opérateur",meta:"Combi"},
   {k:"sous_combi",l:"Taille sous-combi",meta:"Sous-combi"},
   {k:"gants_cond",l:"Taille gants conducteurs",meta:"Gants cond."},
   {k:"gants_cuir",l:"Taille gants cuir",meta:"Gants cuir"},
   {k:"commentaire",l:"Commentaire",t:"area",full:1}
  ],
  status:null,
  pdf:[["agent","Agent",40],["chaussette","Chaussette",24],["chaussure","Chaussure",24],["combi","Combi",30],["sous_combi","Sous-combi",24],["gants_cond","Gants cond.",24],["gants_cuir","Gants cuir",24],["$com","Commentaire",0]]
 }
};

/* ---------- sections ---------- */
var SECTIONS=[
 {id:"electroportatif",nom:"Électroportatif",parent:"materiel",file:"materiel.json",type:"outil",pre:"m",hint:"Machines, batteries, chargeurs…"},
 {id:"upk-machoires",nom:"Mâchoires",parent:"upk",file:"upk-machoires.json",type:"upk",pre:"um",hint:"Mâchoires par taille de câble"},
 {id:"upk-fourreaux",nom:"Fourreaux",parent:"upk",file:"upk-fourreaux.json",type:"upk",pre:"uf",hint:"Fourreaux par taille de câble"},
 {id:"dstm-cablette",nom:"Câblettes / Cordes",parent:"dstm",file:"dstm.json",type:"outil",pre:"d",hint:"Câblettes italiennes Tesmec"},
 {id:"dstm-conso",nom:"Consommables",parent:"dstm",file:"dstm-conso.json",type:"dstmconso",pre:"dc",hint:"Émerillons, noix, chaussettes"},
 {id:"gipfs-noir",nom:"Container noir",parent:"gipfs",file:"gipfs-noir.json",type:"conteneur",pre:"no"},
 {id:"gipfs-jaune",nom:"Container jaune",parent:"gipfs",file:"gipfs-jaune.json",type:"conteneur",pre:"ja"},
 {id:"gipfs-orange",nom:"Container orange",parent:"gipfs",file:"gipfs-orange.json",type:"conteneur",pre:"or"},
 {id:"gipfs-gris",nom:"Container gris",parent:"gipfs",file:"gipfs-gris.json",type:"conteneur",pre:"gr"},
 {id:"gipfs-violet",nom:"Container violet",parent:"gipfs",file:"gipfs-violet.json",type:"conteneur",pre:"vi"},
 {id:"gipfs-blanc",nom:"Container blanc",parent:"gipfs",file:"gipfs-blanc.json",type:"conteneur",pre:"bl"},
 {id:"tst-materiel",nom:"Matériel TST",parent:"tst",file:"tst-materiel.json",type:"mainta",pre:"t",hint:"Toutes les FT · contrôles et retours labo"},
 {id:"tst-cordes",nom:"Cordes, filins et butées à billes",parent:"tst",file:"tst-cordes.json",type:"cordes",pre:"r",hint:"Cordes, filins, butées · contrôles"},
 {id:"tst-levage",nom:"Levage",parent:"camion",file:"tst-levage.json",type:"levage",pre:"l",hint:"Estropes, manilles, poulies, palans"},
 {id:"tst-conso",nom:"Consommables",parent:"tst",file:"tst-consommables.json",type:"conso",pre:"c",hint:"EPI et consommables TST"},
 {id:"tst-camion",nom:"Outillage / inventaire",parent:"camion",file:"tst-camion.json",type:"camion",pre:"k",hint:"Douilles, clés, pinces, marteaux…"},
 {id:"tst-dotation",nom:"Dotation par agent",parent:"tst",file:"tst-dotation.json",type:"dotation",pre:"a",hint:"Tailles et pointures"}
];
var GROUPS=[
 {id:"materiel",nom:"Matériel",hint:"Électroportatif et UPK"},
 {id:"upk",nom:"UPK",parent:"materiel",hint:"Mâchoires et fourreaux"},
 {id:"tst",nom:"TST",hint:"Matériel, cordes, camion, consommables, dotation"},
 {id:"gipfs",nom:"GIPFS",hint:"6 containers : noir, jaune, orange, gris, violet, blanc"},
 {id:"dstm",nom:"DSTM",hint:"Câblettes, consommables, machines et châssis"},
 {id:"camion",nom:"Camion",parent:"tst",hint:"Levage et outillage"}
];
var HOME=["materiel","tst","gipfs","dstm"];
SECTIONS.push({id:"campagnes",nom:"Campagnes de contrôle",file:"tst-campagnes.json",type:"meta",hidden:1,pre:"z"});
TYPES.meta={title:[],fields:[],status:null,noInventory:1,pdf:[]};
TYPES.epi={
 title:["designation"],group:"designation",groupSort:"natural",ok:"conformes",hsLabel:"Réformé",
 fields:[
  {k:"designation",l:"Désignation",req:1,full:1,dl:1},
  {k:"norme",l:"Norme(s)",dl:1,meta:"Norme"},
  {k:"marque",l:"Marque",dl:1,meta:"Marque"},
  {k:"ref",l:"Référence",meta:"Réf."},
  {k:"serie",l:"N° de série",mono:1,meta:"N° série"},
  {k:"fab",l:"Année de fabrication",meta:"Fab."},
  {k:"service",l:"Mise en service",meta:"Service"},
  {k:"date_ctrl",l:"Date du dernier contrôle",meta:"Contrôle"},
  {k:"statut",l:"Conformité",t:"status"},
  {k:"note",l:"Observations",t:"area",full:1},
  {k:"history",l:"Historique des contrôles",t:"history",full:1}
 ],
 status:{key:"statut",opts:[["Conforme","Conforme","ok"],["À recontrôler","À recontrôler","warn"],["Non conforme","Non conforme","bad"],["À vérifier","À vérifier","warn"],["Réformé","Réformé","off"],["","Non renseigné","none"]],def:"À vérifier"},
 revalid:{months:12,ok:["Conforme"]},
 filters:[{k:"marque",l:"Toutes les marques"},{missing:"serie",l:"Tous les n° de série",lm:"N° de série à saisir"}],
 pdf:[["designation","Désignation",32],["norme","Norme",20],["marque","Marque",18],["ref","Réf.",20],["serie","N° de série",28],["service","Service",14],["date_ctrl","Contrôle",16],["$status","Conformité",22],["note","Observations",0]]
};
/* ----- EPI : groupes, sections, accueil ----- */
GROUPS.push(
 {id:"epi",nom:"EPI",hint:"Harnais, lignes de vie, réchappe, JRG, perches"},
 {id:"epi-harnais",nom:"Harnais",parent:"epi",hint:"Collectifs EEL et harnais par agent"},
 {id:"epi-eel",nom:"EEL (collectif)",parent:"epi-harnais",hint:"Perche, sacs anti-coupe"},
 {id:"epi-lignevie",nom:"Ligne de vie",parent:"epi",hint:"Sacs de ligne de vie"},
 {id:"epi-rechappe",nom:"Réchappe",parent:"epi",hint:"Kits de réchappe / mouflage"},
 {id:"epi-perche",nom:"Perche à crocher & coulisseau",parent:"epi"}
);
SECTIONS.push(
 {id:"epi-ag-anastasiades",nom:"Anastassiades",parent:"epi-harnais",file:"epi-ag-anastasiades.json",type:"epi",pre:"q1_"},
 {id:"epi-ag-candelas",nom:"Candelas",parent:"epi-harnais",file:"epi-ag-candelas.json",type:"epi",pre:"q2_"},
 {id:"epi-ag-crescent",nom:"Crescent",parent:"epi-harnais",file:"epi-ag-crescent.json",type:"epi",pre:"q3_"},
 {id:"epi-ag-domigues",nom:"Domigues",parent:"epi-harnais",file:"epi-ag-domigues.json",type:"epi",pre:"q4_"},
 {id:"epi-ag-egasse",nom:"Egasse",parent:"epi-harnais",file:"epi-ag-egasse.json",type:"epi",pre:"q5_"},
 {id:"epi-ag-grignon",nom:"Grignon",parent:"epi-harnais",file:"epi-ag-grignon.json",type:"epi",pre:"q6_"},
 {id:"epi-ag-lanon",nom:"Lanon",parent:"epi-harnais",file:"epi-ag-lanon.json",type:"epi",pre:"q7_"},
 {id:"epi-ag-laurent",nom:"Laurent",parent:"epi-harnais",file:"epi-ag-laurent.json",type:"epi",pre:"q8_"},
 {id:"epi-ag-lecouillard",nom:"Lecouillard",parent:"epi-harnais",file:"epi-ag-lecouillard.json",type:"epi",pre:"q9_"},
 {id:"epi-ag-penninck",nom:"Penninck",parent:"epi-harnais",file:"epi-ag-penninck.json",type:"epi",pre:"q10_"},
 {id:"epi-ag-pesqueux",nom:"Pesqueux",parent:"epi-harnais",file:"epi-ag-pesqueux.json",type:"epi",pre:"q11_"},
 {id:"epi-ag-quentin",nom:"Quentin",parent:"epi-harnais",file:"epi-ag-quentin.json",type:"epi",pre:"q12_"},
 {id:"epi-ag-ricart",nom:"Ricart",parent:"epi-harnais",file:"epi-ag-ricart.json",type:"epi",pre:"q13_"},
 {id:"epi-ag-soligny",nom:"Soligny",parent:"epi-harnais",file:"epi-ag-soligny.json",type:"epi",pre:"q14_"},
 {id:"epi-ag-tsimanga-mukuna",nom:"Tshimanga-Mukuna",parent:"epi-harnais",file:"epi-ag-tsimanga-mukuna.json",type:"epi",pre:"q15_"},
 {id:"epi-ag-vauquelin",nom:"Vauquelin",parent:"epi-harnais",file:"epi-ag-vauquelin.json",type:"epi",pre:"q16_"},
 {id:"epi-ag-wable",nom:"Wable",parent:"epi-harnais",file:"epi-ag-wable.json",type:"epi",pre:"q17_"},
 {id:"epi-eel-preche-8m",nom:"Perche 8 m",parent:"epi-eel",file:"epi-eel-preche-8m.json",type:"epi",pre:"q18_"},
 {id:"epi-eel-sac-n1-anti-coupe",nom:"Sac anti-coupe n°1",parent:"epi-eel",file:"epi-eel-sac-n1-anti-coupe.json",type:"epi",pre:"q19_"},
 {id:"epi-eel-sac-n2-anti-coupe",nom:"Sac anti-coupe n°2",parent:"epi-eel",file:"epi-eel-sac-n2-anti-coupe.json",type:"epi",pre:"q20_"},
 {id:"epi-lv-ee350ev-bleu",nom:"Bleue — EE350EV",parent:"epi-lignevie",file:"epi-lv-ee350ev-bleu.json",type:"epi",pre:"q24_"},
 {id:"epi-lv-bf245tp-noir",nom:"Noire — BF245TP",parent:"epi-lignevie",file:"epi-lv-bf245tp-noir.json",type:"epi",pre:"q22_"},
 {id:"epi-lv-ep533kp-rouge",nom:"Rouge — EP533KP",parent:"epi-lignevie",file:"epi-lv-ep533kp-rouge.json",type:"epi",pre:"q26_"},
 {id:"epi-lv-by968gs-vert-jaune",nom:"Vert / jaune — BY968GS",parent:"epi-lignevie",file:"epi-lv-by968gs-vert-jaune.json",type:"epi",pre:"q23_"},
 {id:"epi-lv-fc627gj-blanc",nom:"Blanche — FC627GJ",parent:"epi-lignevie",file:"epi-lv-fc627gj-blanc.json",type:"epi",pre:"q28_"},
 {id:"epi-lv-jaune-rappel",nom:"Jaune rappel",parent:"epi-lignevie",file:"epi-lv-jaune-rappel.json",type:"epi",pre:"q29_"},
 {id:"epi-lv-sac-de-sangle-80-cm",nom:"Sac de sangle 80 cm",parent:"epi-lignevie",file:"epi-lv-sac-de-sangle-80-cm.json",type:"epi",pre:"q30_"},
 {id:"epi-lv-equipe-tst",nom:"Équipe TST",parent:"epi-lignevie",file:"epi-lv-equipe-tst.json",type:"epi",pre:"q27_"},
 {id:"epi-lv-ee350ev-vole",nom:"EE350EV (volée)",parent:"epi-lignevie",file:"epi-lv-ee350ev-vole.json",type:"epi",pre:"q25_"},
 {id:"epi-re-1-rechappe-120m",nom:"Réchappe n°1 (120 m)",parent:"epi-rechappe",file:"epi-re-1-rechappe-120m.json",type:"epi",pre:"q33_"},
 {id:"epi-re-2-rechappe-120m",nom:"Réchappe n°2 (120 m)",parent:"epi-rechappe",file:"epi-re-2-rechappe-120m.json",type:"epi",pre:"q34_"},
 {id:"epi-re-3-rechappe-120m",nom:"Réchappe n°3 (120 m)",parent:"epi-rechappe",file:"epi-re-3-rechappe-120m.json",type:"epi",pre:"q35_"},
 {id:"epi-re-rechappe-200m",nom:"Réchappe 200 m",parent:"epi-rechappe",file:"epi-re-rechappe-200m.json",type:"epi",pre:"q36_"},
 {id:"epi-re-rechappe-tst",nom:"Réchappe TST",parent:"epi-rechappe",file:"epi-re-rechappe-tst.json",type:"epi",pre:"q37_"},
 {id:"epi-jrg",nom:"JRG — Antichutes à rappel",parent:"epi",file:"epi-jrg.json",type:"epi",pre:"q21_"},
 {id:"epi-pc-perche-et-crocher",nom:"Perche à crocher",parent:"epi-perche",file:"epi-pc-perche-et-crocher.json",type:"epi",pre:"q32_"},
 {id:"epi-pc-coulisseau-tst",nom:"Coulisseau TST",parent:"epi-perche",file:"epi-pc-coulisseau-tst.json",type:"epi",pre:"q31_"}
);
HOME.push("epi");
/* ----- Véhicules ----- */
TYPES.vehicule={
 title:["nom"],group:"categorie",groupSort:"natural",ok:"à jour",noCmd:1,
 groupFn:function(i){return i.categorie||"Divers";},
 fields:[
  {k:"nom",l:"Véhicule",req:1,full:1,dl:1},
  {k:"immat",l:"Immatriculation",mono:1,meta:"Immat."},
  {k:"categorie",l:"Catégorie",dl:1},
  {k:"unite",l:"Unité (km ou h)",dl:1},
  {k:"compteur",l:"Compteur actuel",t:"num",meta:"Compteur"},
  {k:"ct",l:"Prochain contrôle technique",meta:"CT"},
  {k:"entretien_km",l:"Prochain entretien à (km)",t:"num",meta:"Entretien à"},
  {k:"intervalle",l:"Intervalle d'entretien (km)",t:"num"},
  {k:"defaut",l:"Défaut constaté (à faire réparer)",t:"area",full:1,meta:"À réparer"},
  {k:"history",l:"Historique du véhicule",t:"history",full:1}
 ],
 status:{derived:function(i){return vehStatus(i);},
  opts:[["CT dépassé","CT dépassé","bad"],["Entretien à faire","Entretien à faire","bad"],["À réparer","À réparer","bad"],["CT à prévoir","CT à prévoir","warn"],["Entretien à prévoir","Entretien à prévoir","warn"],["À jour","À jour","ok"],["","Non renseigné","none"]]},
 filters:[{k:"categorie",l:"Toutes les catégories"}],
 pdf:[["nom","Véhicule",24],["immat","Immatriculation",24],["compteur","Compteur",16],["unite","Unité",10],["ct","Contrôle technique",20],["entretien_km","Entretien à",16],["$status","État",22],["defaut","Défaut à réparer",0]]
};
SECTIONS.push({id:"vehicules",nom:"Véhicules",file:"vehicules.json",type:"vehicule",pre:"v",hint:"Km, contrôles techniques et entretiens de la flotte"});
HOME.push("vehicules");
/* ----- MALT/CC (mises à la terre, LeQ, shunts) ----- */
TYPES.maltcc={
 title:["designation"],group:"famille",groupSort:"natural",ok:"en service",
 fields:[
  {k:"designation",l:"Désignation",req:1,full:1,dl:1},
  {k:"famille",l:"Famille",dl:1,meta:"Famille"},
  {k:"tension",l:"Tension",dl:1,meta:"Tension"},
  {k:"longueur",l:"Longueur",dl:1,meta:"Long."},
  {k:"section",l:"Section",dl:1,meta:"Section"},
  {k:"icb",l:"Numéro ICB",mono:1,meta:"ICB"},
  {k:"localisation",l:"Localisation / stockage",full:1,dl:1,meta:"Lieu"},
  {k:"date_ctrl",l:"Dernière vérification",meta:"Vérifié"},
  {k:"etat",l:"État",t:"status"},
  {k:"commentaire",l:"Observation",t:"area",full:1}
 ],
 status:{key:"etat",opts:[["En service","En service","ok"],["À recontrôler","À recontrôler","warn"],["HS","Hors service","bad"],["À commander","À commander","warn"],["À créer ICB","À créer ICB","warn"],["","Non renseigné","none"]],def:"En service"},
 revalid:{months:12,ok:["En service"]},
 autoCmd:function(i,st){return st==="À commander"?"À commander":"";},
 filters:[{k:"famille",l:"Toutes les familles"},{k:"longueur",l:"Toutes les longueurs"},{missing:"icb",l:"Tous les ICB",lm:"ICB à créer"}],
 pdf:[["designation","Désignation",30],["famille","Famille",18],["tension","Tension",14],["longueur","Longueur",12],["section","Section",14],["icb","ICB",16],["localisation","Localisation",0],["$status","État",18]]
};
GROUPS.push(
 {id:"maltcc",nom:"MALT/CC",hint:"Mises à la terre, LeQ et shunts"},
 {id:"maltcc-malt",nom:"MALT / CC",parent:"maltcc",hint:"90 kV, 225/400 kV, dépontage, RNL, rouleaux"},
 {id:"maltcc-leq",nom:"LeQ",parent:"maltcc",hint:"Liaisons équipotentielles débrochables, véhicules, DSTM"}
);
SECTIONS.push(
 {id:"maltcc-90",nom:"90 kV",parent:"maltcc-malt",file:"maltcc-90.json",type:"maltcc",pre:"xa",hint:"MALT/CC avec APE 90 kV"},
 {id:"maltcc-225",nom:"225 / 400 kV",parent:"maltcc-malt",file:"maltcc-225.json",type:"maltcc",pre:"xb",hint:"MALT/CC avec APE 225 et 400 kV"},
 {id:"maltcc-depontage",nom:"Dépontage",parent:"maltcc-malt",file:"maltcc-depontage.json",type:"maltcc",pre:"xc",hint:"Collecteurs de terre et MALT à crochet"},
 {id:"maltcc-rnl",nom:"RNL",parent:"maltcc-malt",file:"maltcc-rnl.json",type:"maltcc",pre:"xd",hint:"MALT pour RNL"},
 {id:"maltcc-rouleaux",nom:"Terres à rouleaux",parent:"maltcc-malt",file:"maltcc-rouleaux.json",type:"maltcc",pre:"xe",hint:"Treuils, dérouleuses, caisses DSTM"},
 {id:"maltcc-leq-debrochable",nom:"Débrochable",parent:"maltcc-leq",file:"maltcc-leq-debrochable.json",type:"maltcc",pre:"xf",hint:"LeQ débrochable (nacelle)"},
 {id:"maltcc-leq-vehicules",nom:"Véhicules",parent:"maltcc-leq",file:"maltcc-leq-vehicules.json",type:"maltcc",pre:"xg",hint:"LeQ des véhicules et engins"},
 {id:"maltcc-leq-dstm",nom:"DSTM",parent:"maltcc-leq",file:"maltcc-leq-dstm.json",type:"maltcc",pre:"xh",hint:"LeQ de la caisse de déroulage"},
 {id:"maltcc-shunt",nom:"Shunts",parent:"maltcc",file:"maltcc-shunt.json",type:"maltcc",pre:"xi",hint:"Shunts pince/pince et étau/pince"}
);
HOME.push("maltcc");
/* ----- DSTM : machines (treuils) + châssis ----- */
TYPES.chassis={
 title:["composant"],group:"chassis",groupSort:"natural",ok:"en service",
 fields:[
  {k:"composant",l:"Composant",req:1,full:1,dl:1},
  {k:"chassis",l:"Châssis",dl:1,meta:"Châssis"},
  {k:"longueur",l:"Longueur (axe)",meta:"Long."},
  {k:"serie",l:"N° de série / ICB",mono:1,meta:"N°"},
  {k:"etat",l:"État",t:"status"},
  {k:"commentaire",l:"Observation",t:"area",full:1}
 ],
 status:{key:"etat",opts:[["En service","En service","ok"],["À vérifier","À vérifier","warn"],["À remplacer","À remplacer","warn"],["HS","Hors service","bad"],["","Non renseigné","none"]],def:"En service"},
 filters:[{k:"chassis",l:"Tous les châssis"}],
 pdf:[["chassis","Châssis",22],["composant","Composant",24],["longueur","Longueur",16],["serie","N° de série",26],["$status","État",20],["commentaire","Observation",0]]
};
SECTIONS.push(
 {id:"dstm-machines",nom:"Machines",parent:"dstm",file:"dstm-machines.json",type:"outil",pre:"dm",hint:"Treuils TESMEC (freineuse 4,5 t, 3,5 t)"},
 {id:"dstm-chassis",nom:"Châssis porte touret",parent:"dstm",file:"dstm-chassis.json",type:"chassis",pre:"dx",hint:"Châssis 10 t et 7,5 t · moteur, flexible, axe, frein à disque"}
);
/* ----- Matériel : Groupe électrogène (groupes, brouettes, découpeuses) ----- */
TYPES.groupe={
 title:["designation"],group:"famille",groupSort:"natural",sortField:"num",ok:"en service",
 fields:[
  {k:"designation",l:"Modèle",req:1,full:1,dl:1},
  {k:"famille",l:"Type",dl:1,meta:"Type"},
  {k:"num",l:"Numéro",mono:1,meta:"N°"},
  {k:"bougie",l:"Bougie (NGK)",mono:1,dl:1,meta:"Bougie"},
  {k:"huile",l:"Huile",dl:1,meta:"Huile"},
  {k:"affectation",l:"Affectation",dl:1,meta:"Affecté"},
  {k:"etat",l:"État",t:"status"},
  {k:"commentaire",l:"Observation",t:"area",full:1}
 ],
 status:{key:"etat",opts:[["En service","En service","ok"],["À réviser","À réviser","warn"],["HS","Hors service","bad"],["","Non renseigné","none"]],def:"En service"},
 filters:[{k:"famille",l:"Tous les types"},{k:"affectation",l:"Toutes les affectations"}],
 pdf:[["designation","Modèle",22],["num","N°",10],["famille","Type",20],["bougie","Bougie",16],["huile","Huile",12],["affectation","Affectation",0],["$status","État",18]]
};
SECTIONS.push({id:"materiel-groupe",nom:"Groupe électrogène",parent:"materiel",file:"materiel-groupe.json",type:"groupe",pre:"ge",hint:"Groupes électrogènes, brouettes, découpeuses · bougies et huile"});
/* ----- DSTM : blocs béton ----- */
TYPES.bloc={
 title:["designation"],groupLabel:"Blocs béton",ok:"en service",
 fields:[
  {k:"designation",l:"Type de bloc",req:1,full:1,dl:1},
  {k:"ft",l:"N° de la FT",mono:1,meta:"FT"},
  {k:"poids",l:"Poids",dl:1,meta:"Poids"},
  {k:"nombre",l:"Nombre en stock",t:"num",meta:"Stock"},
  {k:"diametre",l:"Ø de poteau admissible",dl:1,meta:"Ø adm."},
  {k:"longueur",l:"Longueur",dl:1},
  {k:"largeur",l:"Largeur",dl:1},
  {k:"hauteur",l:"Hauteur",dl:1},
  {k:"localisation",l:"Localisation",dl:1,meta:"Lieu"},
  {k:"etat",l:"État",t:"status"},
  {k:"commentaire",l:"Observation",t:"area",full:1}
 ],
 status:{key:"etat",opts:[["En service","En service","ok"],["À commander","À commander","warn"],["HS","Hors service","bad"],["","Non renseigné","none"]],def:"En service"},
 autoCmd:function(i,st){return st==="À commander"?"À commander":"";},
 filters:[{k:"designation",l:"Tous les blocs"}],
 pdf:[["designation","Type de bloc",24],["ft","FT",12],["poids","Poids",12],["nombre","Stock",10],["diametre","Ø adm.",12],["longueur","L",8],["largeur","l",8],["hauteur","h",8],["$status","État",0]]
};
SECTIONS.push({id:"dstm-blocs",nom:"Blocs béton",parent:"dstm",file:"dstm-blocs.json",type:"bloc",pre:"bb",hint:"Blocs béton STH, poteau bois, plat"});
/* ----- DSTM : châssis pour bloc béton ----- */
TYPES.chassisbloc={
 title:["designation"],groupLabel:"Châssis pour bloc béton",ok:"en service",
 fields:[
  {k:"designation",l:"Modèle",req:1,full:1,dl:1},
  {k:"nombre",l:"Nombre en stock",t:"num",meta:"Stock"},
  {k:"dimension",l:"Dimensions",dl:1,meta:"Dim."},
  {k:"masse",l:"Masse",dl:1,meta:"Masse"},
  {k:"capacite",l:"Capacité",dl:1,meta:"Capacité"},
  {k:"photo",l:"Photo (lien)",t:"url"},
  {k:"localisation",l:"Localisation",dl:1,meta:"Lieu"},
  {k:"etat",l:"État",t:"status"},
  {k:"commentaire",l:"Observation",t:"area",full:1}
 ],
 status:{key:"etat",opts:[["En service","En service","ok"],["À commander","À commander","warn"],["HS","Hors service","bad"],["","Non renseigné","none"]],def:"En service"},
 autoCmd:function(i,st){return st==="À commander"?"À commander":"";},
 filters:[{k:"designation",l:"Tous les modèles"}],
 pdf:[["designation","Modèle",24],["nombre","Stock",10],["dimension","Dimensions",20],["masse","Masse",14],["capacite","Capacité",0],["$status","État",18]]
};
SECTIONS.push({id:"dstm-chassisbloc",nom:"Châssis pour bloc béton",parent:"dstm",file:"dstm-chassisbloc.json",type:"chassisbloc",pre:"cb",hint:"Châssis de manutention des blocs béton"});
var VIEWS=[{id:"campagne",nom:"Campagne de contrôle",parent:"tst",hint:"Chargement du camion, résultats, réparations"},{id:"aide",nom:"Mode d'emploi",hidden:1}];
function viewById(id){return VIEWS.filter(function(v){return v.id===id;})[0]||null;}
function grpById(id){return GROUPS.filter(function(g){return g.id===id;})[0]||null;}
function childrenOf(gid){var out=[];SECTIONS.forEach(function(s){if(s.parent===gid&&!s.hidden)out.push(s);});GROUPS.forEach(function(g){if(g.parent===gid)out.push(g);});VIEWS.forEach(function(v){if(v.parent===gid)out.push(v);});
 /* ordre d'affichage dans TST */var ord=["electroportatif","upk","materiel-groupe","upk-machoires","upk-fourreaux","dstm-cablette","dstm-conso","dstm-machines","dstm-chassis","dstm-blocs","dstm-chassisbloc","gipfs-noir","gipfs-jaune","gipfs-orange","gipfs-gris","gipfs-violet","gipfs-blanc","tst-materiel","tst-cordes","campagne","camion","tst-conso","tst-dotation","tst-levage","tst-camion"];out.sort(function(a,b){return ord.indexOf(a.id)-ord.indexOf(b.id);});return out;}
function sectionsUnder(gid){var out=[];childrenOf(gid).forEach(function(c){if(secById(c.id))out.push(c);else if(grpById(c.id))out=out.concat(sectionsUnder(c.id));});return out;}
function secById(id){return SECTIONS.filter(function(s){return s.id===id;})[0]||null;}

var PREVIEW=location.pathname.indexOf("/apercu/")>-1;
var BASE=PREVIEW?"apercu/":"";
var KP=PREVIEW?"apercu-":"";
var REPO={owner:"alexislanon-collab",repo:"electroportatif",path:"",branch:"main"};
var PAGE_URL=location.origin+location.pathname;
var TKEY="electro-gh-token";
var DEMOKEY="demo-eel";
var APPVER="65";
function keysFor(sid){
 if(sid==="electroportatif"&&!PREVIEW)return {d:"electro-draft-v2",i:"electro-inv",o:"electro-open"};
 return {d:KP+"inv-"+sid+"-draft",i:KP+"inv-"+sid+"-inv",o:KP+"inv-"+sid+"-open"};
}
function jget(k,def){try{var v=localStorage.getItem(k);return v?JSON.parse(v):def;}catch(e){return def;}}

var store={};
SECTIONS.forEach(function(s){var k=keysFor(s.id);store[s.id]={DATA:null,SHA:null,draft:null,err:"",INV:jget(k.i,null),openG:jget(k.o,{})||{}};});

/* état de la section courante */
var view="home",curSid=null,T=null;
var DATA=null,SHA=null,INV=null,openG={};
var DKEY="",IKEY="",OKEY="";
var ui=freshUi();
var admin={on:false,demo:false,token:"",draft:null,busy:false,msg:"",ok:"",arm:"",scope:null,name:""};
/* clés individuelles (côté appli) : passphrase -> {nom, périmètre modifiable}.
   scope null = admin complet (Alexis). Le jeton GitHub de publication est fourni
   dans la clé après « ~ » (jamais stocké dans le code public). */
var KEYS={
 "miguel-rd47":{nom:"Miguel",scope:["upkctrl","dstm","vehicules","ge"]},
 "david-kp28":{nom:"David",scope:["upk"]},
 "remy-nv54":{nom:"Remy",scope:["upkctrl","tst"]},
 "james-gf19":{nom:"James",scope:["upkctrl","gipfs"]},
 "franck-ep63":{nom:"Franck",scope:["upkctrl","epi"]},
 "mathieu-ha86":{nom:"Mathieu",scope:["upkctrl","epi"]},
 "fabrice-ro11":{nom:"Fabrice",scope:[]},
 "leo-mc73":{nom:"Léo",scope:["maltcc","upkctrl"]}
};
var DOMLABEL={electro:"Électroportatif",upk:"UPK",upkctrl:"Contrôle UPK",tst:"TST",gipfs:"GIPFS",dstm:"DSTM",epi:"EPI",vehicules:"Véhicules",maltcc:"MALT/CC",ge:"Groupe électrogène"};
function domOf(sid){
 if(sid==="materiel-groupe")return "ge";
 if(sid==="electroportatif")return "electro";
 if(/^upk/.test(sid))return "upk";
 if(/^gipfs/.test(sid))return "gipfs";
 if(/^dstm/.test(sid))return "dstm";
 if(/^epi/.test(sid))return "epi";
 if(sid==="vehicules")return "vehicules";
 if(/^maltcc/.test(sid))return "maltcc";
 return "tst";
}
function canEditSec(sid){return !!(admin.on&&(admin.scope==null||(sid&&admin.scope.indexOf(domOf(sid))>=0)));}
/* droit de réaliser un contrôle : comme l'édition, plus « Contrôle UPK » sur la partie UPK */
function canControl(sid){return !!(admin.on&&(admin.scope==null||canEditSec(sid)||(domOf(sid)==="upk"&&admin.scope.indexOf("upkctrl")>=0)));}
function scopeLabel(sc){return (sc&&sc.length)?sc.map(function(d){return DOMLABEL[d]||d;}).join(", "):"consultation seule";}
var sheet=null;
var app=document.getElementById("app");
function freshUi(){return {q:"",st:"all",f:{},ry:"",rv:"",lf:"",ct:""};}

function saveCtx(){if(!curSid)return;var s=store[curSid];s.DATA=DATA;s.SHA=SHA;s.draft=admin.draft;s.INV=INV;s.openG=openG;}
function loadCtx(sid){
 saveCtx();curSid=sid;var s=store[sid],k=keysFor(sid),sec=secById(sid);
 DATA=s.DATA;SHA=s.SHA;admin.draft=s.draft;INV=s.INV;openG=s.openG;T=TYPES[sec.type];
 DKEY=k.d;IKEY=k.i;OKEY=k.o;REPO.path=BASE+sec.file;
}
function saveOpen(){try{localStorage.setItem(OKEY,JSON.stringify(openG));}catch(e){}}
function saveInv(){try{if(INV)localStorage.setItem(IKEY,JSON.stringify(INV));else localStorage.removeItem(IKEY);}catch(e){}}

/* ---------- utilitaires ---------- */
var I={
 search:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
 pin:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/></svg>',
 qr:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><path d="M14 14h3v3h-3zM20 14v1M14 20h1M17 17h4v4h-4"/></svg>',
 key:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M17 6l3 3M15 8l2 2"/></svg>',
 plus:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
 back:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
 pdf:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8z"/><path d="M14 3v5h5M12 11v6M9 14l3 3 3-3"/></svg>',
 cart:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.5 12h11L21 7H6"/></svg>',
 cam:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>',
 check:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>',
 arrow:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg>',
 ext:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>',
 cal:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="17" rx="2"/><path d="M3 9h18M8 3v4M16 3v4"/></svg>',
 alert:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17v.5"/></svg>'
};
function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];});}
function norm(s){return String(s==null?"":s).normalize("NFD").replace(/[̀-ͯ]/g,"").toLowerCase();}
function clone(o){return JSON.parse(JSON.stringify(o));}
function cur(){return admin.draft||DATA;}
function lsGet(k){try{return localStorage.getItem(k);}catch(e){return null;}}
function lsSet(k,v){try{if(v==null)localStorage.removeItem(k);else localStorage.setItem(k,v);}catch(e){}}
function natCmp(a,b){return String(a).localeCompare(String(b),"fr",{numeric:true,sensitivity:"base"});}
function today(){var d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");}
function frToday(){var d=new Date();return String(d.getDate()).padStart(2,"0")+"/"+String(d.getMonth()+1).padStart(2,"0")+"/"+d.getFullYear();}
function frMonth(){var d=new Date();return String(d.getMonth()+1).padStart(2,"0")+"/"+d.getFullYear();}
/* parse « jj/mm/aaaa » ou « mm/aaaa » -> Date (ou null) */
function vehDate(s){s=String(s||"").trim();var a=s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);if(a){var y=+a[3];if(y<100)y+=2000;return new Date(y,+a[2]-1,+a[1]);}var b=s.match(/^(\d{1,2})\/(\d{4})$/);if(b)return new Date(+b[2],+b[1]-1,1);return null;}
/* statut d'un véhicule avec le TYPE d'alerte (CT / entretien / réparation) */
function vehStatus(i){
 var now=new Date();now.setHours(0,0,0,0);var MONTH=30*864e5,has=false;
 var ctBad=false,ctWarn=false,entBad=false,entWarn=false;
 var d=vehDate(i.ct);if(d){has=true;var df=d-now;if(df<0)ctBad=true;else if(df<=MONTH)ctWarn=true;}
 var e=i.entretien_km,c=i.compteur;
 if(e!==""&&e!=null&&c!==""&&c!=null){var ne=Number(e),nc=Number(c);if(!isNaN(ne)&&!isNaN(nc)){has=true;if(nc>=ne)entBad=true;else if(nc>=ne-1000)entWarn=true;}}
 var def=String(i.defaut||"").trim();
 if(ctBad)return "CT dépassé";
 if(entBad)return "Entretien à faire";
 if(def)return "À réparer";
 if(ctWarn)return "CT à prévoir";
 if(entWarn)return "Entretien à prévoir";
 return has||def?"À jour":"";
}
/* échéances d'un véhicule : CT dans X mois / entretien dans X km */
function vehRemind(i){
 var out=[],now=new Date();now.setHours(0,0,0,0);
 var d=vehDate(i.ct);
 if(d){var days=Math.round((d-now)/864e5);
  if(days<0)out.push({t:"bad",txt:"CT dépassé depuis "+(-days)+" j"});
  else{var mo=Math.round(days/30);out.push({t:days<=30?"warn":"ok",txt:"CT "+(mo>=2?"dans "+mo+" mois":days<=31?"dans "+days+" j":"dans 1 mois")+" · "+esc(i.ct)});}
 }
 var e=i.entretien_km,c=i.compteur,un=i.unite==="h"?"h":"km";
 if(e!==""&&e!=null&&c!==""&&c!=null){var ne=Number(e),nc=Number(c);if(!isNaN(ne)&&!isNaN(nc)){var dk=ne-nc;
  if(dk<=0)out.push({t:"bad",txt:"Entretien dépassé de "+(-dk)+" "+un});
  else out.push({t:dk<=1000?"warn":"ok",txt:"Entretien dans "+dk+" "+un+" · à "+ne+" "+un});}}
 var df=String(i.defaut||"").trim();
 if(df)out.push({t:"bad",txt:"Défaut à réparer : "+df});
 return out;
}
function vehRemindHtml(i,acts){
 var rem=vehRemind(i),h='<div class="vehremind"><div class="vr-head">Échéances</div>';
 h+=rem.length?rem.map(function(r){return '<div class="vr-line vr-'+r.t+'">'+esc(r.txt)+'</div>';}).join(""):'<div class="vr-line vr-none">Aucune échéance renseignée</div>';
 if(acts){h+='<div class="vr-acts">';
  if(vehDate(i.ct))h+='<button type="button" class="btn ok" id="b-ics">'+I.cal+'Rappel au calendrier</button>';
  h+='<button type="button" class="btn" id="b-signal">'+I.alert+'Signaler un défaut</button></div>';
 }
 return h+'</div>';
}
/* fichier .ics (événement journée + alarme 30 j avant) pour le prochain CT */
function vehICS(i){
 var d=vehDate(i.ct);if(!d)return null;
 function z(n){return String(n).padStart(2,"0");}
 function dd(x){return x.getFullYear()+z(x.getMonth()+1)+z(x.getDate());}
 var n=new Date(),stamp=dd(n)+"T"+z(n.getHours())+z(n.getMinutes())+"00Z";
 var sum="CT — "+(i.nom||"")+(i.immat?" "+i.immat:"");
 return ["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//EEL Basse-Seine//Vehicules//FR","CALSCALE:GREGORIAN","METHOD:PUBLISH",
  "BEGIN:VEVENT","UID:veh-"+(i.id||Date.now())+"@eel-basse-seine","DTSTAMP:"+stamp,
  "DTSTART;VALUE=DATE:"+dd(d),"DTEND;VALUE=DATE:"+dd(new Date(d.getTime()+864e5)),
  "SUMMARY:"+sum,"DESCRIPTION:Échéance du contrôle technique (flotte EEL Basse-Seine).",
  "BEGIN:VALARM","ACTION:DISPLAY","DESCRIPTION:"+sum,"TRIGGER:-P30D","END:VALARM",
  "END:VEVENT","END:VCALENDAR"].join("\r\n");
}
function frDate(s){var m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(s||"");return m?m[3]+"/"+m[2]+"/"+m[1]:(s||"");}
function parseD(s){s=String(s||"").trim();var m=/^(\d{1,2})\/(\d{4})$/.exec(s);if(m)return new Date(+m[2],+m[1]-1,1);m=/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s);if(m)return new Date(+m[3],+m[2]-1,+m[1]);return null;}
function addM(d,n){var x=new Date(d.getTime());x.setMonth(x.getMonth()+n);return x;}
function focusId(id){var e=document.getElementById(id);if(e)e.focus();}
function fieldBy(k){return T.fields.filter(function(f){return f.k===k;})[0];}
function flagLabel(k){var f=T.fields.filter(function(x){return x.t==="flags";})[0];if(!f)return k;var o=f.opts.filter(function(x){return x[0]===k;})[0];return o?o[1]:k;}
function years(d){return ((d||cur()).config.years||[]).slice().sort();}

/* ---------- logique par type ---------- */
/* contrôle périmé ? (date « jj/mm/aaaa » + périodicité en mois) */
function ctrlExpired(s,months){var d=parseD(s);if(!d)return false;return addM(d,months)<new Date();}
function statusOfT(t,i,d){
 if(!t.status)return null;
 var v;
 if(t.status.derived)v=t.status.derived(i);
 else if(t.status.fromResults){v="";var ys=((d&&d.config.years)||[]).slice().sort().reverse();for(var n=0;n<ys.length;n++){var rv=i.res&&i.res[ys[n]];if(rv){v=rv;break;}}}
 else v=i[t.status.key]==null?"":i[t.status.key];
 if(t.revalid&&t.revalid.ok.indexOf(v)>=0&&ctrlExpired(i[t.revalid.from||"date_ctrl"],t.revalid.months))return "À recontrôler";
 return v;
}
/* bloc « validité du contrôle » affiché en fiche */
function ctrlRemindHtml(i,T){
 if(!T.revalid)return "";
 var base=parseD(i[T.revalid.from||"date_ctrl"]);
 var h='<div class="vehremind"><div class="vr-head">Validité du contrôle · tous les '+T.revalid.months+' mois</div>';
 if(!base)h+='<div class="vr-line vr-none">Pas de date de contrôle renseignée</div>';
 else{var end=addM(base,T.revalid.months),days=Math.round((end-new Date())/864e5),ds=String(end.getDate()).padStart(2,"0")+"/"+String(end.getMonth()+1).padStart(2,"0")+"/"+end.getFullYear();
  if(days<0)h+='<div class="vr-line vr-bad">À recontrôler — dépassé depuis '+(-days)+' j</div>';
  else{var mo=Math.round(days/30);h+='<div class="vr-line vr-'+(days<=30?"warn":"ok")+'">Valable jusqu\'au '+ds+' · '+(mo>=2?"dans "+mo+" mois":"dans "+days+" j")+'</div>';}
 }
 return h+'</div>';
}
function statusOf(i){return statusOfT(T,i,cur());}
function stOpt(t,v){if(!t.status)return null;var o=t.status.opts.filter(function(x){return x[0]===v;})[0];return o||[v,v||"Non renseigné","none"];}
function toneOf(t,v){var o=stOpt(t,v);return o?o[2]:"none";}
function piecesOf(t,i){if(!t.pieces)return 1;var n=Number(i[t.pieces]);return isNaN(n)||i[t.pieces]===""?1:n;}
function orderInfo(t,i,d){
 var st=statusOfT(t,i,d),auto=t.autoCmd?t.autoCmd(i,st):"";
 if(i.commander)return {on:true,note:i.cmd_note||auto||""};
 if(auto)return {on:true,note:auto,auto:true};
 return {on:false};
}
function groupOf(i){if(T.groupFn)return T.groupFn(i);if(!T.group)return T.groupLabel||"Liste";var v=i[T.group];return v===""||v==null?(T.groupEmpty||"Sans désignation"):String(v);}
function titleOf(i){
 var parts=T.title.map(function(k){return i[k]?{k:k,v:i[k]}:null;}).filter(Boolean);
 if(!parts.length&&T.fallback)parts=[{k:T.fallback,v:i[T.fallback]}];
 return parts.map(function(p){var f=fieldBy(p.k);return '<span'+(f&&f.mono?' class="mono"':'')+'>'+esc(p.v)+'</span>';}).join("")||'<span>—</span>';
}
function titleText(i){var v=T.title.map(function(k){return i[k];}).filter(Boolean).join(" ");return v||(T.fallback?i[T.fallback]:"")||"";}
function sortItems(a){
 var gi={};a.forEach(function(i,n){var g=groupOf(i);if(!(g in gi))gi[g]=n;});if("Divers" in gi)gi["Divers"]=1e9;
 a.sort(function(x,y){
  var gx=groupOf(x),gy=groupOf(y);
  if(gx!==gy){if(T.groupSort==="first")return gi[gx]-gi[gy];return T.groupSort==="natural"?natCmp(gx,gy):norm(gx).localeCompare(norm(gy));}
  if(T.groupSort==="first")return 0;
  if(T.sortField){var sc=natCmp(x[T.sortField]||"",y[T.sortField]||"");if(sc)return sc;}
  return natCmp(titleText(x),titleText(y))||String(x.serie||x.icb||"").localeCompare(String(y.serie||y.icb||""));
 });
}

/* ---------- brouillon ---------- */
function diffCount(base,draft){
 if(!draft||!base)return 0;
 var n=0,m={},ids={};base.items.forEach(function(i){m[i.id]=JSON.stringify(i);});
 draft.items.forEach(function(i){ids[i.id]=1;if(m[i.id]!==JSON.stringify(i))n++;});
 base.items.forEach(function(i){if(!ids[i.id])n++;});
 var a=clone(draft.config),b=clone(base.config);delete a.maj;delete b.maj;
 if(JSON.stringify(a)!==JSON.stringify(b))n++;
 return n;
}
function dirtyIds(){
 if(!admin.draft)return {};
 var o={},m={};DATA.items.forEach(function(i){m[i.id]=JSON.stringify(i);});
 admin.draft.items.forEach(function(i){if(m[i.id]!==JSON.stringify(i))o[i.id]=1;});
 return o;
}
function changeCount(){return diffCount(DATA,admin.draft);}
function ensureDraft(){if(!admin.draft)admin.draft=clone(DATA);}
function saveDraft(){lsSet(DKEY,changeCount()?JSON.stringify(admin.draft):null);}
function touch(){admin.draft.config.maj=today();}

/* ---------- inventaire ---------- */
function invOn(){return !!(admin.on&&canEditSec(view)&&INV&&secById(view)&&!T.noInventory);}
function invStats(){var n=0,s=0;cur().items.forEach(function(i){n++;if(INV.seen[i.id])s++;});return {n:n,s:s};}
function endInventory(){
 ensureDraft();var found=0,miss=0,inv=T.inv,d=today();
 admin.draft.items.forEach(function(i){
  if(T.invQty){if(INV.seen[i.id]){if(i.qte===""&&i.qte_init!=="")i.qte=i.qte_init;}else if(i.qte_init===1)i.qte=0;}
  if(INV.seen[i.id]){found++;i.vu=d;if(inv&&inv.reset.indexOf(i[T.status.key])>-1)i[T.status.key]=inv.found;}
  else{miss++;if(inv&&inv.from.indexOf(i[T.status.key])>-1)i[T.status.key]=inv.missing;}
 });
 admin.draft.config.inventaire=frToday();touch();
 INV=null;saveInv();saveDraft();admin.arm="";
 admin.ok="Inventaire terminé : "+found+" ligne"+(found>1?"s":"")+" trouvée"+(found>1?"s":"")+", "+miss+" non trouvée"+(miss>1?"s":"")+(inv?" (passées en « À vérifier » si elles étaient disponibles)":"")+". Contrôlez puis touchez « Publier pour l'équipe ».";
}

/* ---------- filtres ---------- */
function filtering(){
 if(ui.q.trim()||ui.st!=="all"||ui.rv||ui.lf)return true;
 for(var k in ui.f)if(ui.f[k])return true;
 return !!(invOn()&&INV.onlyTodo);
}
function hay(i){
 var p=[];T.fields.forEach(function(f){var v=i[f.k];if(v==null)return;if(f.t==="flags")p.push((v||[]).map(flagLabel).join(" "));else if(f.t==="results")for(var y in v)p.push(v[y]);else p.push(v);});
 if(i.history)i.history.forEach(function(x){p.push(x.date,x.verif,x.obs);});p.push(i.cmd_note||"");return norm(p.join(" "));
}
function filtered(){
 var q=norm(ui.q).split(/\s+/).filter(Boolean),d=cur(),ry=ui.ry||String(years(d).slice(-1)[0]||"");
 return d.items.filter(function(i){
  if(invOn()&&INV.onlyTodo&&INV.seen[i.id])return false;
  if(ui.st==="$cmd"){if(!orderInfo(T,i,d).on)return false;}
  else if(ui.st!=="all"&&statusOf(i)!==ui.st)return false;
  for(var k in ui.f){var fv=ui.f[k];if(!fv)continue;var fd=fieldBy(k);
   if(k.indexOf("$miss_")===0){if(i[k.slice(6)])return false;continue;}
   if(fd&&fd.t==="flags"){if((i[k]||[]).indexOf(fv)<0)return false;}
   else if(String(i[k]==null?"":i[k])!==(fv==="$empty"?"":fv))return false;}
  if(ui.lf){var L=T.life&&T.life(i);if((L?L.k:"none")!==ui.lf)return false;}
  if(ui.rv){var rv=(i.res&&i.res[ry])||"";if(ui.rv==="$empty"?rv!=="":rv!==ui.rv)return false;}
  if(!q.length)return true;
  var h=hay(i),hc=h.replace(/[^a-z0-9]/g,"");return q.every(function(t){var tc=t.replace(/[^a-z0-9]/g,"");return h.indexOf(t)>-1||(tc&&hc.indexOf(tc)>-1);});
 });
}
function distinct(k){var s={};cur().items.forEach(function(i){var v=i[k];s[v==null?"":String(v)]=1;});return Object.keys(s);}

/* ---------- rendu ---------- */
function header(title,sub,isSection,backLabel){
 var h='<header class="top"><div class="wrap">';
 if(backLabel)h+='<button class="back" id="b-home" type="button">'+I.back+esc(backLabel)+'</button>';
 h+='<div class="hrow"><div class="htitle">'+(view==="home"?'<img class="hlogo" src="logo.png" alt="" width="58" height="66">':'')+'<div><h1>'+esc(title)+'</h1>'+(sub?'<div class="sub">'+sub+'</div>':'')+'</div></div><div class="hbtns">';
 h+='<button class="btn scanbtn" id="b-scan-top" type="button">'+I.cam+'Scanner</button>';
 h+='<button class="btn" id="b-help" type="button" aria-label="Mode d\'emploi">?</button><button class="btn" id="b-qr" type="button">'+I.qr+'QR code</button>';
 if(isSection)h+='<button class="btn" id="b-pdf" type="button">'+I.pdf+'PDF</button>';
 h+='<button class="btn'+(admin.on?' on':'')+'" id="b-admin" type="button" aria-pressed="'+admin.on+'">'+I.key+(admin.on?(admin.name&&admin.scope?esc(admin.name):admin.demo?'Mode démo':'Mode admin'):'Admin')+'</button>';
 return h+'</div></div></div><div class="tape" aria-hidden="true"></div></header>';
}
function previewBanner(){return PREVIEW?'<div class="preview"><div class="wrap">Aperçu <b>version '+esc(APPVER)+'</b> : les données ici sont une copie, la vraie page n\'est pas modifiée.</div></div>':'';}
function footer(){return '<footer class="wrap">Consultation libre · modifications réservées aux administrateurs<br><span class="ver">Version '+esc(APPVER)+'</span></footer>';}

function render(){
 var fa=document.activeElement,fid=fa&&fa.id,ss=fa&&fa.selectionStart;
 if(view==="home")renderHome();else if(grpById(view))renderGroup();else if(view==="campagne")renderCamp();else if(view==="aide")renderHelp();else renderSection();
 afterRender(fid,ss);
}
/* re-render en conservant la position de défilement (fenêtre ET fiche) pour enchaîner le contrôle sans remonter */
var noAnim=false;
function reRenderKeep(){
 var sh=document.querySelector(".sheet"),sy=sh?sh.scrollTop:0;
 var wy=window.pageYOffset||document.documentElement.scrollTop||0;
 noAnim=true;render();noAnim=false;
 window.scrollTo(0,wy);
 var sh2=document.querySelector(".sheet");if(sh2)sh2.scrollTop=sy;
}

function tileStats(secs){
 var r={loaded:true,err:false,ok:0,lines:0,pcs:0,tags:{},cmd:0,inv:false,draft:false,date:"",okWord:""};
 secs.forEach(function(sec){
  var s=store[sec.id],d=s.draft||s.DATA,t=TYPES[sec.type];
  if(!d){r.loaded=false;if(s.err)r.err=true;return;}
  if(secs.length===1)r.okWord=t.ok;
  d.items.forEach(function(i){
   r.lines++;r.pcs+=piecesOf(t,i);
   if(t.status){var st=statusOfT(t,i,d),tone=toneOf(t,st);
    if(tone==="ok")r.ok++;
    else if((tone==="warn"||tone==="bad")&&stOpt(t,st)[1]!=="À commander"){var lb=stOpt(t,st)[1];r.tags[lb]=r.tags[lb]||{n:0,tone:tone};r.tags[lb].n++;}}
   if(orderInfo(t,i,d).on)r.cmd++;
   if(t.life){var L=t.life(i);if(L&&(L.k==="perimee"||L.k==="bientot")){var lb2=L.k==="perimee"?"Périmées":"Fin de vie < 6 mois";r.tags[lb2]=r.tags[lb2]||{n:0,tone:L.tone};r.tags[lb2].n++;}}
  });
  if(s.INV)r.inv=true;if(s.draft&&diffCount(s.DATA,s.draft))r.draft=true;
  if(secs.length===1)r.date=d.config.inventaire||"";
 });
 return r;
}
function tileHtml(nom,secs,attr,hint){
 var r=tileStats(secs);
 var h='<button type="button" class="tile" '+attr+'><span class="t-name">'+esc(nom)+'</span>';
 if(!r.loaded&&!r.lines)h+='<span class="t-sub">'+(r.err?'Chargement impossible':'Chargement…')+'</span>';
 else if(!r.lines)h+='<span class="t-sub">'+(hint?esc(hint)+' · ':'')+'aucun matériel pour l\'instant</span>';
 else{
  if(r.okWord)h+='<span class="t-big"><b>'+r.ok+'</b> '+esc(r.okWord)+' / '+r.lines+' ligne'+(r.lines>1?'s':'')+'</span>';
  else h+='<span class="t-big"><b>'+r.lines+'</b> ligne'+(r.lines>1?'s':'')+'</span>';
  h+='<span class="t-sub">'+(hint?esc(hint):'')+(r.date?(hint?' · ':'')+'inventaire du '+esc(r.date):'')+'</span>';
 }
 var tags='',keys=Object.keys(r.tags).sort(function(a,b){return r.tags[b].n-r.tags[a].n;}).slice(0,3);
 keys.forEach(function(k){tags+='<span class="pill p-'+r.tags[k].tone+'">'+r.tags[k].n+' '+esc(k.toLowerCase())+'</span>';});
 if(r.cmd)tags+='<span class="pill p-cmd">'+r.cmd+' à commander</span>';
 if(admin.on&&r.inv)tags+='<span class="pill p-out">Inventaire en cours</span>';
 if(admin.on&&r.draft)tags+='<span class="pill p-off">Brouillon non publié</span>';
 if(tags)h+='<span class="t-tags">'+tags+'</span>';
 return h+'<span class="t-go" aria-hidden="true">'+I.arrow+'</span></button>';
}
function renderHome(){
 saveCtx();
 var h=previewBanner()+header("EEL Basse‑Seine","Inventaire matériel · choisissez une section",false,"")+'<main class="wrap">';
 h+='<div class="tiles">';
 HOME.forEach(function(id){
  var g=grpById(id);
  if(g)h+=tileHtml(g.nom,sectionsUnder(g.id),'data-sec="'+g.id+'"',g.hint);
  else{var sec=secById(id);h+=tileHtml(sec.nom,[sec],'data-sec="'+sec.id+'"',"");}
 });
 h+='</div></main>'+footer();
 if(sheet)h+=renderSheet();
 app.innerHTML=h;
}
function renderGroup(){
 saveCtx();
 var g=grpById(view);
 var h=previewBanner()+header(g.nom,"Choisissez une partie",false,g.parent?grpById(g.parent).nom:"Accueil")+'<main class="wrap">';
 if(g.id==="upk")h+='<button type="button" class="btn primary bigctrl" id="b-ctrl-start">'+I.check+'Réaliser un contrôle</button>';
 h+='<div class="tiles">';
 childrenOf(g.id).forEach(function(c){h+=viewById(c.id)?campTile():tileHtml(c.nom,secById(c.id)?[c]:sectionsUnder(c.id),'data-sec="'+c.id+'"',secHint(c));});
 h+='</div></main>'+footer()+pubBar();
 if(sheet)h+=renderSheet();
 app.innerHTML=h;
}
function contDesc(cfg){return [cfg.taille,cfg.poids,cfg.ref?"réf. "+cfg.ref:""].filter(Boolean).join(" · ");}
function secHint(c){var sc=secById(c.id);if(!sc||sc.type!=="conteneur")return c.hint;var d=sdata(c.id);if(!d)return "";var t=contDesc(d.config),eq=d.config.equipement||[];return t+(eq.length?(t?" · ":"")+"équipé : "+eq.join(", ").toLowerCase():"");}
function backLabel(sec){return sec.parent?grpById(sec.parent).nom:"Accueil";}

function adminBar(sec){
 var h="";
 if(invOn()){
  var is=invStats(),pc=is.n?Math.round(is.s*100/is.n):0;
  h+='<section class="adminbar invbar"><h3>Inventaire en cours</h3><p>Commencé le '+esc(frDate(INV.start))+'. Cochez chaque matériel trouvé. Touchez une ligne pour corriger une information'+(T.status&&T.status.derived&&T.fields.some(function(f){return f.k==="qte";})?' ou la quantité présente':'')+'. Vous pouvez fermer la page et reprendre plus tard sur ce téléphone.</p>';
  h+='<div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="'+is.n+'" aria-valuenow="'+is.s+'"><span style="width:'+pc+'%"></span></div><div class="ptext"><b>'+is.s+'</b> / '+is.n+' lignes pointées</div>';
  h+='<div class="row"><button class="btn'+(INV.onlyTodo?' on':'')+'" id="b-inv-todo" type="button" aria-pressed="'+!!INV.onlyTodo+'">Seulement les non pointés</button><button class="btn" id="b-add" type="button">'+I.plus+'Ajouter</button></div>';
  if(admin.arm==="end")h+='<div class="notice">'+(T.inv?'Le matériel coché passe en « Disponible ». Le matériel non coché qui était disponible passe en « À vérifier ». Le reste ne change pas.':'Le matériel coché reçoit la date du jour comme « vu le ». Les états et résultats ne sont pas modifiés.')+'</div>';
  if(admin.arm==="cancel")h+='<div class="notice">Les coches seront effacées. Les modifications déjà faites restent en brouillon.</div>';
  h+='<div class="row"><button class="btn primary'+(admin.arm==="end"?' armed':'')+'" id="b-inv-end" type="button">'+(admin.arm==="end"?'Confirmer : terminer':'Terminer l\'inventaire')+'</button><button class="btn danger'+(admin.arm==="cancel"?' armed':'')+'" id="b-inv-cancel" type="button">'+(admin.arm==="cancel"?'Confirmer l\'abandon':'Abandonner')+'</button></div>';
  return h+'</section>';
 }
 if(!admin.on)return "";
 if(!canEditSec(view))return '<section class="adminbar"><h3>Consultation · '+esc(sec.nom)+'</h3><p>Cette partie n\'est pas dans votre périmètre : vous pouvez tout voir et scanner, mais pas la modifier.</p></section>';
 var hasRes=T.fields.some(function(f){return f.t==="results";});
 h+='<section class="adminbar"><h3>Administration · '+esc(sec.nom)+'</h3><p>Touchez une ligne pour la modifier. Vos changements restent en brouillon sur cet appareil jusqu\'à ce que vous les publiiez. L\'équipe les voit environ 1 minute après.</p>';
 h+='<div class="row"><button class="btn primary" id="b-add" type="button">'+I.plus+'Ajouter</button>';
 if(!T.noInventory)h+='<button class="btn" id="b-inv-start" type="button">Démarrer un inventaire</button>';
 if(hasRes){var ny=(years().slice(-1)[0]||new Date().getFullYear()-1)+1;h+='<button class="btn'+(admin.arm==="year"?' armed-ok':'')+'" id="b-year" type="button">'+(admin.arm==="year"?'Confirmer : ajouter '+ny:'Nouvelle campagne '+ny)+'</button>';}
 h+='<button class="btn" id="b-cfg" type="button">Réglages</button><button class="btn" id="b-logout" type="button">Retirer ma clé</button></div>';
 if(admin.arm==="year")h+='<div class="notice">Une colonne « '+((years().slice(-1)[0]||0)+1)+' » vide sera ajoutée à chaque matériel. Les résultats des années précédentes sont conservés.</div>';
 if(admin.msg)h+='<div class="notice">'+esc(admin.msg)+'</div>';
 if(admin.ok)h+='<div class="notice ok">'+esc(admin.ok)+'</div>';
 return h+'</section>';
}

function filterBar(){
 var d=cur(),h='<div class="filters"><div class="search">'+I.search+'<input id="q" class="digits" type="search" autocorrect="off" spellcheck="false" placeholder="Chercher : nom, ICB, FT, référence…" value="'+esc(ui.q)+'" autocomplete="off" aria-label="Rechercher"></div>';
 (T.filters||[]).forEach(function(fl){
  if(fl.missing){var nm=d.items.filter(function(i){return !i[fl.missing];}).length;if(!nm&&!ui.f["$miss_"+fl.missing])return;
   h+='<select class="fsel" data-f="$miss_'+fl.missing+'" aria-label="'+esc(fl.l)+'"><option value="">'+esc(fl.l)+'</option><option value="1"'+(ui.f["$miss_"+fl.missing]?' selected':'')+'>'+esc(fl.lm)+' ('+nm+')</option></select>';return;}
  if(fl.life){
   var lc={};d.items.forEach(function(i){var L=T.life(i);var k=L?L.k:"none";lc[k]=(lc[k]||0)+1;});
   var lo=[["perimee","Périmées"],["bientot","Fin de vie dans moins de 6 mois"],["manq","Date manquante"],["ok","En règle"]];
   h+='<select id="f-lf" aria-label="Durée de vie"><option value="">Toutes les durées de vie</option>'+lo.filter(function(o){return lc[o[0]];}).map(function(o){return '<option value="'+o[0]+'"'+(ui.lf===o[0]?' selected':'')+'>'+o[1]+' ('+lc[o[0]]+')</option>';}).join("")+'</select>';
   return;
  }
  if(fl.results){
   var ys=years(d);if(!ys.length)return;
   var ry=ui.ry||String(ys[ys.length-1]);
   h+='<div class="fpair"><select id="f-ry" aria-label="Année de résultat">'+ys.slice().reverse().map(function(y){return '<option value="'+y+'"'+(String(y)===ry?' selected':'')+'>Résultat '+y+'</option>';}).join("")+'</select>';
   var vals={};d.items.forEach(function(i){var v=(i.res&&i.res[ry])||"";vals[v]=(vals[v]||0)+1;});
   h+='<select id="f-rv" aria-label="Valeur du résultat"><option value="">Tous les résultats</option>'+Object.keys(vals).sort(function(a,b){return (a===""?1:0)-(b===""?1:0)||natCmp(a,b);}).map(function(v){var key=v===""?"$empty":v;return '<option value="'+esc(key)+'"'+(ui.rv===key?' selected':'')+'>'+esc(v||"Pas de résultat")+' ('+vals[v]+')</option>';}).join("")+'</select></div>';
   return;
  }
  var cur_=ui.f[fl.k]||"",opts;
  if(fl.flags){var fd=fieldBy(fl.k),cnt={};d.items.forEach(function(i){(i[fl.k]||[]).forEach(function(x){cnt[x]=(cnt[x]||0)+1;});});
   opts=fd.opts.filter(function(o){return cnt[o[0]];}).map(function(o){return '<option value="'+o[0]+'"'+(cur_===o[0]?' selected':'')+'>'+esc(o[1])+' ('+cnt[o[0]]+')</option>';}).join("");}
  else{var vs=distinct(fl.k).sort(function(a,b){if(!a)return 1;if(!b)return -1;return fl.sort==="natural"?natCmp(a,b):a.localeCompare(b);});
   if(vs.length<2&&!cur_)return;
   opts=vs.map(function(v){var key=v===""?"$empty":v;return '<option value="'+esc(key)+'"'+(cur_===key?' selected':'')+'>'+esc(v||fl.empty||"Non renseigné")+'</option>';}).join("");}
  h+='<select class="fsel" data-f="'+fl.k+'" aria-label="'+esc(fl.l)+'"><option value="">'+esc(fl.l)+'</option>'+opts+'</select>';
 });
 return h+'</div>';
}

function summaryBar(items){
 var d=cur(),h='<div class="summary">',total=items.length;
 h+='<button type="button" class="stat" data-st="all" aria-pressed="'+(ui.st==="all")+'"><b>'+total+'</b><span>Tout</span></button>';
 if(T.status){
  var c={};items.forEach(function(i){var s=statusOf(i);c[s]=(c[s]||0)+1;});
  T.status.opts.forEach(function(o){if(!c[o[0]])return;h+='<button type="button" class="stat s-'+o[2]+'" data-st="'+esc(o[0])+'" aria-pressed="'+(ui.st===o[0])+'"><b>'+c[o[0]]+'</b><span>'+esc(o[1])+'</span></button>';});
  Object.keys(c).forEach(function(v){if(!T.status.opts.some(function(o){return o[0]===v;}))h+='<button type="button" class="stat" data-st="'+esc(v)+'" aria-pressed="'+(ui.st===v)+'"><b>'+c[v]+'</b><span>'+esc(v)+'</span></button>';});
 }
 var nc=items.filter(function(i){return orderInfo(T,i,d).on;}).length;
 var dup=T.status&&T.status.opts.some(function(o){return o[1]==="À commander";});
 if(nc)h+='<button type="button" class="stat s-cmd" data-st="$cmd" aria-pressed="'+(ui.st==="$cmd")+'"><b>'+nc+'</b><span>'+(dup?'Liste de commande':'À commander')+'</span></button>';
 return h+'</div>';
}

function itemHtml(i,dirty){
 var d=cur(),seen=invOn()&&!!INV.seen[i.id],meta=[],chips="";
 T.fields.forEach(function(f){
  var v=i[f.k];if(!f.meta||v==null||v==="")return;
  var lab=f.meta===1?"":f.meta+" ";
  meta.push(esc(lab)+(f.mono?'<span class="mono">'+esc(v)+'</span>':esc(v)+(f.unit&&/^[\d.,]+$/.test(String(v))?f.unit:"")));
 });
 if(i.vu)meta.push("Vu le "+esc(frDate(i.vu)));
 if(T===TYPES.conteneur&&!i.icb&&i.qte_init===1)chips+='<span class="res r-warn">ICB à saisir</span>';
 if(T.life){var LV=T.life(i);if(LV)chips+='<span class="res r-'+LV.tone+'">'+esc(LV.txt)+'</span>';}
 var ff=T.fields.filter(function(f){return f.t==="flags";})[0];
 if(ff&&(i[ff.k]||[]).length)chips+=(i[ff.k]||[]).map(function(x){return '<span class="chip">'+esc(flagLabel(x))+'</span>';}).join("");
 var rf=T.fields.filter(function(f){return f.t==="results";})[0],rh="";
 if(rf){var ys=years(d).slice().reverse().filter(function(y){return i.res&&i.res[y];}).slice(0,4);
  rh="";}
 var qty=T.qty?T.qty(i):(T.pieces==="nb"&&(+i.nb||1)>1?"×"+i.nb:"");
 var st=T.status?statusOf(i):null,o=orderInfo(T,i,d);
 var h='<li class="item edit'+(invOn()?' inv':'')+(seen?' seen':'')+(dirty[i.id]?' dirty':'')+'" data-id="'+esc(i.id)+'" tabindex="0" role="button">';
 if(invOn())h+='<button type="button" class="chk" data-chk="'+esc(i.id)+'" aria-pressed="'+seen+'" aria-label="'+(seen?'Trouvé':'Marquer comme trouvé')+'"></button>';
 h+='<div class="it-main"><div class="it-title">'+titleOf(i)+(qty?'<span class="nb">'+esc(qty)+'</span>':'')+'</div>';
 if(meta.length)h+='<div class="it-meta">'+meta.map(function(m){return '<span>'+m+'</span>';}).join("")+'</div>';
 if(chips||rh)h+='<div class="it-chips">'+chips+rh+'</div>';
 if(i.commentaire)h+='<div class="it-com">'+esc(i.commentaire)+'</div>';
 if(o.on)h+='<div class="it-cmd">'+I.cart+'À commander'+(o.note?' : '+esc(o.note):'')+'</div>';
 if(i.lien)h+='<a class="it-link" href="'+esc(i.lien)+'" target="_blank" rel="noopener">'+I.ext+'Fiche produit</a>';
 h+='</div><div class="it-side">';
 if(T.status){var so=stOpt(T,st);h+='<span class="pill p-'+so[2]+'">'+esc(so[1])+'</span>';}
 if(i.localisation)h+='<span class="loc">'+I.pin+esc(i.localisation)+'</span>';
 var ca=campActive();if(ca&&i.suivi&&i.suivi.c===campKey(ca)&&(i.suivi.e==="camion"||i.suivi.e==="reparation"))h+='<span class="pill p-'+ETAPES[i.suivi.e][1]+'">'+esc(ETAPES[i.suivi.e][0])+'</span>';
 return h+'</div></li>';
}

function renderSection(){
 var sec=secById(curSid),h=previewBanner();
 if(!DATA){
  var err=store[curSid].err;
  h+=header(sec.nom,"",true,backLabel(sec))+'<main class="wrap"><div class="empty">'+(err?esc(err)+' <br><br><button class="btn" id="b-retry" type="button">Réessayer</button>':'Chargement de la liste…')+'</div></main>';
  if(sheet)h+=renderSheet();
  app.innerHTML=h;return;
 }
 var d=cur(),items=d.items,cfg=d.config;
 var f=filtered(),groups=[],gm={};
 f.forEach(function(i){var k=groupOf(i);if(!gm[k]){gm[k]={name:k,items:[]};groups.push(gm[k]);}gm[k].items.push(i);});
 if(T.groupSort==="natural")groups.sort(function(a,b){return natCmp(a.name,b.name);});
 else if(T.groupSort==="first")groups.sort(function(a,b){return (a.name==="Divers")-(b.name==="Divers");});
 var dirty=dirtyIds();
 var sub=(cfg.inventaire?'Inventaire du '+esc(cfg.inventaire)+' · ':'')+(cfg.maj?'mis à jour le '+esc(frDate(cfg.maj))+' · ':'')+items.length+' ligne'+(items.length>1?'s':'');
 h+=header(sec.nom,sub,true,backLabel(sec))+'<main class="wrap">'+adminBar(sec);
 if(sec.type==="conteneur"){var cdsc=contDesc(cfg),ceq=cfg.equipement||[];h+='<section class="contbox"><div class="cdesc">'+(cdsc?esc(cdsc):'Référence, taille et poids à renseigner (Réglages)')+'</div>'+(ceq.length?'<div class="ceq"><b>Équipement du container :</b> '+ceq.map(esc).join(" · ")+'</div>':'')+'</section>';}
 if(cfg.dotation_type&&cfg.dotation_type.length)h+='<details class="info"><summary>Dotation type par agent (cordes)</summary><ul>'+cfg.dotation_type.map(function(x){return '<li>'+esc(x)+'</li>';}).join("")+'</ul></details>';
 if(!items.length){
  h+='<div class="empty"><p><b>Aucun matériel dans '+esc(sec.nom)+' pour l\'instant.</b></p><p>'+(admin.on?'Touchez « Ajouter » pour créer la première ligne.':'La liste sera bientôt complétée.')+'</p></div>';
 } else {
  h+=summaryBar(items)+filterBar();
  var single=groups.length===1&&!T.group;
  h+='<div class="count">'+f.length+' ligne'+(f.length>1?'s':'')+(filtering()?' affichée'+(f.length>1?'s':'')+' · <a href="#" id="reset">tout afficher</a>':(single?'':' · <a href="#" id="open-all">tout ouvrir</a> · <a href="#" id="close-all">tout fermer</a>'))+'</div>';
  if(!groups.length)h+='<div class="empty">Aucun matériel ne correspond à cette recherche.</div>';
  groups.forEach(function(g){
   var n=g.items.length,ok=0;if(T.status)g.items.forEach(function(i){if(toneOf(T,statusOf(i))==="ok")ok++;});
   var isOpen=single||filtering()||!!openG[g.name];
   var gs=0;if(invOn())g.items.forEach(function(i){if(INV.seen[i.id])gs++;});
   var gc=g.items.some(function(i){return orderInfo(T,i,d).on;});
   var cnt=invOn()?'<small class="'+(gs===n?'done':'')+'"><b>'+gs+'</b> / '+n+' pointés</small>':(T.status?'<small><b>'+ok+'</b> '+esc(T.ok)+' / '+n+'</small>':'<small>'+n+'</small>');
   h+='<section class="group"><button type="button" class="ghead" data-g="'+esc(g.name)+'" aria-expanded="'+isOpen+'"><span class="chev" aria-hidden="true"></span><h2>'+esc(g.name)+'</h2>'+(gc?'<span class="dot-cmd" title="Matériel à commander"></span>':'')+cnt+'</button>';
   if(!isOpen){h+='</section>';return;}
   h+='<ul class="items">'+g.items.map(function(i){return itemHtml(i,dirty);}).join("")+'</ul></section>';
  });
 }
 h+='</main>'+footer();
 var cc=changeCount();
 if(admin.on&&cc&&canControl(view))h+='<div class="spacer"></div><div class="pub" role="region" aria-label="Publication"><div class="wrap"><span>'+(admin.demo?'Mode démo · '+cc+' modif. (non enregistrée'+(cc>1?'s':'')+')':cc+' modification'+(cc>1?'s':'')+' en brouillon')+'</span><div class="row"><button class="btn ghost" id="b-discard" type="button">Annuler tout</button>'+(admin.demo?'<button class="btn" type="button" disabled>Démo — non enregistré</button>':'<button class="btn" id="b-pub" type="button"'+(admin.busy?' disabled':'')+'>'+(admin.busy?'Publication…':'Publier pour l\'équipe')+'</button>')+'</div></div></div>';
 if(sheet)h+=renderSheet();
 app.innerHTML=h;
}
var CAM={stream:null,loop:0};
function stopCamera(){if(CAM.stream){CAM.stream.getTracks().forEach(function(t){try{t.stop();}catch(e){}});CAM.stream=null;}CAM.track=null;CAM.torch=false;if(CAM.loop){clearInterval(CAM.loop);CAM.loop=0;}}
/* Lecteur de codes 2D (Data Matrix + QR), moteur zxing-wasm hébergé avec l'appli */
var ZX=null,zxReady=null;
function loadZX(){
 if(ZX)return Promise.resolve(ZX);
 if(!zxReady)zxReady=import("./zxing/reader/index.js?v=23").then(function(m){
  if(m.setZXingModuleOverrides)m.setZXingModuleOverrides({locateFile:function(p,prefix){return (""+p).slice(-5)===".wasm"?"./zxing_reader.wasm?v=23":(prefix+p);}});
  ZX=m;return m;
 },function(e){zxReady=null;throw e;});
 return zxReady;
}
function matchCode(txt){var qq=norm(txt).replace(/[^a-z0-9]/g,"");if(qq.length<3)return null;var r=upkSearch(txt);
 for(var i=0;i<r.length;i++){if(norm(r[i].i.icb).replace(/[^a-z0-9]/g,"")===qq)return r[i];}
 for(var j=0;j<r.length;j++){var ic=norm(r[j].i.icb).replace(/[^a-z0-9]/g,"");if(ic&&(qq.indexOf(ic)>-1||ic.indexOf(qq)>-1))return r[j];}
 return r.length===1?r[0]:null;}
function startCamera(){
 if(CAM.stream)return;
 if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){sheet.camerr="Caméra non disponible sur cet appareil.";render();return;}
 navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"}}}).then(function(st){
  if(!sheet||sheet.mode!=="identify"||!sheet.cam){st.getTracks().forEach(function(t){t.stop();});return;}
  CAM.stream=st;var vv=document.getElementById("cam-v");if(!vv){stopCamera();return;}vv.srcObject=st;vv.play();
  try{var tr=st.getVideoTracks()[0],caps=tr.getCapabilities?tr.getCapabilities():{};CAM.track=tr;CAM.torch=!!(caps&&caps.torch);if(caps&&caps.zoom)tr.applyConstraints({advanced:[{zoom:Math.min(caps.zoom.max,2)}]});if(sheet)sheet._camready=1;}catch(e){}
  loadZX().then(function(zx){
   var cv=document.createElement("canvas"),busy=false;
   CAM.loop=setInterval(function(){
    if(busy)return;
    var vd=document.getElementById("cam-v");if(!vd||!CAM.stream||!vd.videoWidth)return;
    cv.width=vd.videoWidth;cv.height=vd.videoHeight;var cx=cv.getContext("2d");cx.drawImage(vd,0,0);
    var img;try{img=cx.getImageData(0,0,cv.width,cv.height);}catch(e){return;}
    busy=true;
    zx.readBarcodes(img,{formats:["DataMatrix","QRCode"],tryHarder:true,maxNumberOfSymbols:1}).then(function(res){
     busy=false;if(!CAM.stream||!sheet||sheet.mode!=="identify")return;
     if(res&&res.length&&res[0].text){var txt=res[0].text;
      if(CAM.lastCode===txt&&Date.now()-(CAM.lastT||0)<2500)return;CAM.lastCode=txt;CAM.lastT=Date.now();
      if(sheet.dom==="find"){var me=scanMatch(sheet.scope,txt);
       if(me){var dd=scanDupes(sheet.scope,me.i);stopCamera();sheet.cam=false;scanFeedback();
        if(dd.length>1){sheet.q=idValOf(me.i);sheet.camerr="";}else{sheet.found={sid:me.sid,id:me.i.id};sheet.reformArm=false;sheet.reformMsg="";sheet.presentMsg="";}render();}
       else{var cand=scanSearch(sheet.scope,txt);stopCamera();sheet.cam=false;sheet.q=txt;sheet.camerr=cand.length?"":"Code lu : « "+txt.slice(0,24)+" » — aucune correspondance. Essayez avec le modèle, l'année ou le n°.";render();}}
      else{var m=matchCode(txt);
       if(m){stopCamera();sheet={mode:"controle",id:m.i.id,sid:m.sid,ans:{},fromScan:true};render();}
       else{sheet.camerr="Code lu : « "+txt.slice(0,24)+" » — aucun matériel correspondant dans la base.";render();}}}
    },function(){busy=false;});
   },300);
  }).catch(function(){sheet.camerr="Lecteur de code indisponible (connexion ?).";render();});
 }).catch(function(err){sheet.camerr=(err&&err.name==="NotAllowedError")?"Accès caméra refusé. Autorisez la caméra puis réessayez.":"Impossible d'ouvrir la caméra.";sheet.cam=false;render();});
}
function afterRender(fid,ss){
 if(fid){var el=document.getElementById(fid);if(el){el.focus();try{if(ss!=null)el.setSelectionRange(ss,ss);}catch(e){}}}
 if(sheet&&sheet.mode==="qr")drawQR();
 if(sheet&&sheet.mode==="identify"&&sheet.cam&&!sheet.frozen){
  if(!CAM.stream)startCamera();
  else{var vv=document.getElementById("cam-v");if(vv&&!vv.srcObject){vv.srcObject=CAM.stream;vv.play().catch(function(){});}}
 }
 if(!(sheet&&sheet.mode==="identify"&&sheet.cam&&!sheet.frozen)&&CAM.stream)stopCamera();
}

/* ---------- feuilles (formulaires) ---------- */
function dl(id,vals){return '<datalist id="'+id+'">'+vals.map(function(v){return '<option value="'+esc(v)+'">';}).join("")+'</datalist>';}
function uniq(k){var s={};cur().items.forEach(function(i){if(i[k]!=null&&i[k]!=="")s[i[k]]=1;});return Object.keys(s).sort(natCmp);}
function qrUrl(){return PAGE_URL+(view!=="home"?"#"+view:"");}

/* Catalogue EPI : objet -> norme (saisie guidée + homogène). Modifiable. */
var EPICAT=[
 {des:"Harnais antichute",norme:"EN 361"},
 {des:"Ceinture à cuissardes",norme:"EN 813"},
 {des:"Ceinture de maintien",norme:"EN 358"},
 {des:"Longe",norme:"EN 354"},
 {des:"Longe de maintien",norme:"EN 358"},
 {des:"Longe absorbeur",norme:"EN 354 / EN 355"},
 {des:"Absorbeur d'énergie",norme:"EN 355"},
 {des:"Antichute à rappel automatique",norme:"EN 360"},
 {des:"Antichute mobile sur support rigide",norme:"EN 353-1"},
 {des:"Antichute mobile sur support flexible",norme:"EN 353-2"},
 {des:"Coulisseau",norme:"EN 353-2"},
 {des:"ASAP",norme:"EN 12841 / EN 353-2"},
 {des:"Connecteur",norme:"EN 362"},
 {des:"Mousqueton",norme:"EN 362"},
 {des:"Corde",norme:"EN 1891"},
 {des:"Ligne de vie corde",norme:"EN 1891"},
 {des:"Ligne de vie temporaire",norme:"EN 795"},
 {des:"Sangle",norme:"EN 795 B"},
 {des:"Sangle d'ancrage",norme:"EN 795 B"},
 {des:"Pur anneau",norme:"EN 795 / EN 566"},
 {des:"Poulie",norme:"EN 12278"},
 {des:"Bloqueur / poignée",norme:"EN 567"},
 {des:"Descendeur",norme:"EN 12841 / EN 341"},
 {des:"Réchappe",norme:"EN 341 / EN 1496"},
 {des:"Casque",norme:"EN 397"},
 {des:"Casque isolant",norme:"EN 397 / EN 50365"},
 {des:"Casquette anti-heurt",norme:"EN 812"},
 {des:"Gants",norme:"EN 388"},
 {des:"Lunettes",norme:"EN 166"},
 {des:"Chaussures de sécurité",norme:"EN ISO 20345"}
];
function epiNorme(des){des=String(des||"").trim().toLowerCase();for(var i=0;i<EPICAT.length;i++){if(EPICAT[i].des.toLowerCase()===des)return EPICAT[i].norme;}return null;}
function formField(f,it){
 var id="f-"+f.k,v=it[f.k],cls='field'+(f.full||f.t==="area"||f.t==="flags"||f.t==="results"?' full':'');
 if(f.t==="history"){return '<div class="'+cls+'"><span class="flabel">'+esc(f.l)+'</span>'+histHtml(it[f.k])+'</div>';}
 if(f.t==="area")return '<div class="'+cls+'"><label for="'+id+'">'+esc(f.l)+'</label><textarea id="'+id+'">'+esc(v)+'</textarea></div>';
 if(f.t==="status"){var so=T.status.opts.slice();if(v&&!so.some(function(o){return o[0]===v;}))so.push([v,v]);
  return '<div class="'+cls+'"><label for="'+id+'">'+esc(f.l)+'</label><select id="'+id+'">'+so.map(function(o){return '<option value="'+esc(o[0])+'"'+(String(v==null?"":v)===o[0]?' selected':'')+'>'+esc(o[1])+'</option>';}).join("")+'</select></div>';}
 if(f.t==="choice"){var co=[""].concat(f.opts);if(v&&co.indexOf(v)<0)co.push(v);
  return '<div class="'+cls+'"><label for="'+id+'">'+esc(f.l)+'</label><select id="'+id+'">'+co.map(function(o){return '<option value="'+esc(o)+'"'+(String(v||"")===o?' selected':'')+'>'+esc(o||"—")+'</option>';}).join("")+'</select></div>';}
 if(f.t==="flags")return '<div class="'+cls+'"><span class="flabel">'+esc(f.l)+'</span><div class="flagbox">'+f.opts.map(function(o){return '<label class="cb"><input type="checkbox" data-flag="'+f.k+'" value="'+o[0]+'"'+((v||[]).indexOf(o[0])>-1?' checked':'')+'> '+esc(o[1])+'</label>';}).join("")+'</div></div>';
 if(f.t==="results"){var ys=years().slice().reverse();
  return '<div class="'+cls+'"><span class="flabel">'+esc(f.l)+'</span><div class="resgrid">'+ys.map(function(y){var rv=(v&&v[y])||"",ro=RESULTS.map(function(r){return r[0];});if(rv&&ro.indexOf(rv)<0)ro.push(rv);
   return '<label class="ry"><span>'+y+'</span><select data-res="'+y+'"><option value="">—</option>'+ro.map(function(o){return '<option value="'+esc(o)+'"'+(rv===o?' selected':'')+'>'+esc(o)+'</option>';}).join("")+'</select></label>';}).join("")+'</div></div>';}
 if(f.k==="icb"){
  var pc={};cur().items.forEach(function(x){var m=/^(.*-)\d+$/.exec(String(x.icb||""));if(m){var k=m[1].toUpperCase();pc[k]=(pc[k]||0)+1;}});
  var pre=Object.keys(pc).sort(function(a,b){return pc[b]-pc[a];}).slice(0,6);
  return '<div class="'+cls+'"><label for="'+id+'">'+esc(f.l)+'</label><input id="'+id+'" class="digits" inputmode="text" autocapitalize="characters" autocorrect="off" autocomplete="off" spellcheck="false" value="'+esc(v==null?"":v)+'" placeholder="Ex. : DIB1-0047800">'+(pre.length?'<div class="prechips">'+pre.map(function(x){return '<button type="button" class="chip prechip" data-pre="'+esc(x)+'">'+esc(x)+'</button>';}).join("")+'</div>':'')+'</div>';
 }
 var type=f.t==="num"?'type="number" inputmode="decimal"':f.t==="url"?'type="url" inputmode="url"':'';
 return '<div class="'+cls+'"><label for="'+id+'">'+esc(f.l)+'</label><input id="'+id+'" '+type+(/^(serie|cesar|ref|ref_facom|ref_dc|mainta)$/.test(f.k)?' class="digits" autocorrect="off" spellcheck="false"':'')+' value="'+esc(v==null?"":v)+'"'+(f.dl?' list="dl-'+f.k+'"':'')+(f.ph?' placeholder="'+esc(f.ph)+'"':'')+(f.req?' required':'')+'></div>';
}

var VKEY="electro-verif";
var QUEST={
 machoire:{nom:"Mâchoire",items:[
  {id:"m1",q:"Les inscriptions sur les mâchoires sont lisibles dans leur intégralité.",good:"OUI"},
  {id:"m2",q:"La vis de desserrage est endommagée.",good:"NON",rep:"La vis a été remplacée ?"},
  {id:"m3",q:"Le taraudage de la vis de desserrage est endommagé.",good:"NON",rep:"Il a été réparé ?"},
  {id:"m4",q:"Les vis de presserrage sont endommagées.",good:"NON",rep:"Elles ont été remplacées ?"},
  {id:"m5",q:"Les taraudages des vis de presserrage sont endommagés.",good:"NON",rep:"Ils ont été réparés ?"},
  {id:"m6",q:"Les inserts des taraudages des vis de presserrage sont endommagés.",good:"NON"},
  {id:"m7",q:"L\'état de surface des profils en queue d\'aronde est endommagé.",good:"NON",rep:"Il a été réparé ?"},
  {id:"m8",q:"La partie interne (striée) est endommagée.",good:"NON"},
  {id:"m9",q:"Plus de 10% des stries sont usées.",good:"NON"},
  {id:"m10",q:"Un défaut sur la partie interne peut endommager le câble.",good:"NON",rep:"Il a été éliminé ?"},
  {id:"m11",q:"Profils en queue d\'aronde recouverts de graisse MOLYKOTE.",type:"action"}
 ]},
 fourreau:{nom:"Fourreau",items:[
  {id:"f1",q:"Les inscriptions sur l\'étiquette de l\'élingue sont lisibles dans leur intégralité.",good:"OUI"},
  {id:"f2",q:"La cosse arceau est déformée ou absente.",good:"NON"},
  {id:"f3",q:"Une des cosses cœur est déformée ou absente.",good:"NON"},
  {id:"f4",q:"Des brins de l\'élingue sont coupés.",good:"NON"},
  {id:"f5",q:"L\'élingue est déformée (écrasement, traces de chocs…).",good:"NON"},
  {id:"f6",q:"Il est possible de séparer l\'élingue du corps.",good:"NON"},
  {id:"f7",q:"Référence du corps",type:"text"},
  {id:"f8",q:"Inscriptions gravées sur le corps",type:"text"},
  {id:"f9",q:"Les inscriptions sur le corps sont lisibles dans leur intégralité.",good:"OUI"},
  {id:"f10",q:"Les 2 parties du corps s\'ouvrent et se ferment correctement, sans point dur ni jeu excessif.",good:"OUI"},
  {id:"f11",q:"Les charnières présentent des traces de coups.",good:"NON"},
  {id:"f12",q:"Après fermeture, les 2 demi-parties joignent parfaitement.",good:"OUI"},
  {id:"f13",q:"L\'examen visuel du corps révèle la présence de fissures.",good:"NON"},
  {id:"f14",q:"Les points d\'ancrage de l\'élingue sont déformés.",good:"NON"},
  {id:"f15",q:"Les glissières en queue d\'aronde sont endommagées.",good:"NON",rep:"Elles ont été réparées ?"}
 ]}
};
function secData(sid){var s=store[sid];return s&&(s.draft||s.DATA);}
function secItem(sid,id){var d=secData(sid);return d?d.items.filter(function(x){return x.id===id;})[0]:null;}
function editItemIn(sid,id,fn){var s=store[sid];if(!s.DATA)return;if(!s.draft)s.draft=clone(s.DATA);var it=s.draft.items.filter(function(x){return x.id===id;})[0];if(it)fn(it);s.draft.config.maj=today();lsSet(keysFor(sid).d,diffCount(s.DATA,s.draft)?JSON.stringify(s.draft):null);if(curSid===sid){DATA=s.DATA;admin.draft=s.draft;}}
function upkSearch(q){var qq=norm(q).replace(/[^a-z0-9]/g,"");if(!qq)return [];var out=[];["upk-machoires","upk-fourreaux"].forEach(function(sid){var d=secData(sid);if(!d)return;d.items.forEach(function(i){var hay=(String(i.icb||"")+" "+String(i.frappe||"")+" "+String(i.cesar||"")).toLowerCase().replace(/[^a-z0-9]/g,"");if(hay.indexOf(qq)>-1)out.push({sid:sid,i:i});});});return out;}
QUEST.epi={nom:"EPI",items:[
 {id:"e1",q:"Le marquage est présent et lisible (norme, n° de série, fabricant).",good:"OUI"},
 {id:"e2",q:"Sangles, coutures, corde : coupure, usure, brûlure ou trace chimique.",good:"NON"},
 {id:"e3",q:"Parties métalliques (mousquetons, boucles, descendeur) : corrosion, déformation, fissure.",good:"NON"},
 {id:"e4",q:"Fonctionnement (ouverture, fermeture, verrouillage, blocage) correct.",good:"OUI"},
 {id:"e5",q:"Trace de choc, de chute ou de surcharge.",good:"NON"},
 {id:"e6",q:"Date de péremption / durée de vie fabricant dépassée.",good:"NON"}
]};
function questFor(sid){var sec=secById(sid)||{};if(sec.type==="epi")return QUEST.epi;return sid==="upk-fourreaux"?QUEST.fourreau:QUEST.machoire;}
function epiSecs(){return SECTIONS.filter(function(s){return s.type==="epi";});}
function epiStrip(s){return norm(s).replace(/[^a-z0-9]+/g,"");}
/* on coupe la saisie sur espaces, / . , ; (pas sur l'apostrophe) puis on retire le reste : « pur'ann » → « purann », « 02/19 » → « 02 » « 19 » */
function epiTokens(q){return norm(q).split(/[\s/;:_-]+/).map(function(t){return t.replace(/[^a-z0-9]/g,"");}).filter(function(t){return t.length>=2;});}
/* champs identifiants (pour un match code scanné) et champs de recherche (indices) */
var FIND_IDS=["icb","frappe","cesar","serie","ref"];
var FIND_HAY=["icb","frappe","cesar","serie","ref","mainta","designation","description","carac","marque","cmu","norme","fab","service","longueur","diametre","categorie","couleur","note","commentaire"];
function findIdText(i){var k=FIND_IDS.filter(function(x){return i[x];})[0];return k?((k==="icb"?"ICB ":k==="serie"?"N° ":"")+i[k]):"";}
function scanHay(i){return FIND_HAY.map(function(k){return epiStrip(i[k]);}).filter(Boolean).join(" ");}
/* recherche multi-indices sur un périmètre de sections (croise modèle, année, n°…), garde les meilleures correspondances */
function scanSearch(sids,q){var toks=epiTokens(q);if(!toks.length)return [];
 var out=[],max=0;
 (sids||[]).forEach(function(sid){var d=secData(sid);if(!d)return;d.items.forEach(function(i){
  var hay=scanHay(i),sc=0;toks.forEach(function(t){if(hay.indexOf(t)>-1)sc++;});
  if(sc>0){out.push({sid:sid,i:i,score:sc});if(sc>max)max=sc;}
 });});
 out=out.filter(function(o){return o.score===max;});
 out.sort(function(a,b){return natCmp(String(a.i.designation||a.i.description||""),String(b.i.designation||b.i.description||""));});
 return out;}
/* match d'un code scanné : retrouve un identifiant connu À L'INTÉRIEUR du code lu */
function scanMatch(sids,txt){var qq=epiStrip(txt);if(qq.length<4)return null;var m=[];
 (sids||[]).forEach(function(sid){var d=secData(sid);if(!d)return;var vole=/vol/.test(sid)?1:0;d.items.forEach(function(i){
  FIND_IDS.forEach(function(k){var sc=epiStrip(i[k]);if(!sc||sc.length<4)return;
   if(sc===qq)m.push({sid:sid,i:i,vole:vole,len:sc.length,exact:1});
   else if(qq.indexOf(sc)>-1||sc.indexOf(qq)>-1)m.push({sid:sid,i:i,vole:vole,len:sc.length,exact:0});});
 });});
 if(!m.length)return null;
 m.sort(function(a,b){return (b.exact-a.exact)||(a.vole-b.vole)||(b.len-a.len);});
 return m[0];}
function openElement(sid,id){stopCamera();loadCtx(sid);view=sid;openG={};sheet={mode:canEditSec(sid)?"edit":"view",id:id};render();}
/* après un geste rapide (Conforme/Réformer) : on revient au scan, prêt pour le suivant */
function scanNext(msg){if(!sheet)return;sheet.found=null;sheet.reformArm=false;sheet.reformMsg="";sheet.presentMsg="";sheet.q="";sheet.okMsg=msg||"";sheet.cam=true;sheet.frozen=null;sheet.camerr="";render();}
/* retour sensoriel à la lecture d'un code */
function scanFeedback(){try{if(navigator.vibrate)navigator.vibrate(60);}catch(e){}
 try{var AC=window.AudioContext||window.webkitAudioContext;if(AC){var c=scanFeedback.ac||(scanFeedback.ac=new AC());var o=c.createOscillator(),g=c.createGain();o.frequency.value=880;o.connect(g);g.connect(c.destination);g.gain.setValueAtTime(.12,c.currentTime);g.gain.exponentialRampToValueAtTime(.001,c.currentTime+.18);o.start();o.stop(c.currentTime+.18);}}catch(e){}}
/* items d'un périmètre partageant le même identifiant (doublons) */
function scanDupes(sids,it){var k=FIND_IDS.filter(function(x){return it[x];})[0];if(!k)return [];var v=epiStrip(it[k]);if(v.length<4)return [];var out=[];
 (sids||[]).forEach(function(sid){var d=secData(sid);if(!d)return;d.items.forEach(function(i){if(FIND_IDS.some(function(kk){return epiStrip(i[kk])===v;}))out.push({sid:sid,i:i});});});return out;}
function idValOf(it){var k=FIND_IDS.filter(function(x){return it[x];})[0];return k?it[k]:"";}
function controlResult(sid,ans){
 var ok=true,probs=[];
 questFor(sid).items.forEach(function(q){
  if(q.type)return;
  var a=ans[q.id]||"";
  if(a&&a!==q.good){if(q.rep&&ans[q.id+"_rep"]==="OUI")return;ok=false;probs.push(q.q);}
 });
 return {conforme:ok,probs:probs};
}
function syncControl(){
 if(!sheet||sheet.mode!=="controle")return;var a=sheet.ans;
 var d=document.getElementById("cf-date");if(d)a.__date=d.value;
 var v=document.getElementById("cf-verif");if(v)a.__verif=v.value;
 var o=document.getElementById("cf-obs");if(o)a.__obs=o.value;
 [].slice.call(document.querySelectorAll(".qtext")).forEach(function(x){a[x.dataset.q]=x.value;});
}
function cleanAns(a){var o={};for(var k in a){if(k.indexOf("__")!==0)o[k]=a[k];}return o;}
function initiales(n){n=String(n||"").trim();if(!n)return "?";var p=n.split(/\s+/);return (p[0][0]+(p.length>1?p[p.length-1][0]:"")).toUpperCase();}
var STTONE={"Conforme":"ok","Non conforme":"bad","À contrôler":"warn","À vérifier":"warn","Détruit":"off","Réformé":"off"};
function histHtml(hh){
 if(!hh||!hh.length)return '<p class="help">Aucun contrôle enregistré pour l\'instant.</p>';
 var a=hh.slice().reverse();
 return '<ol class="timeline">'+a.map(function(x,n){
  var ras=!x.obs||/^\s*ras\s*$/i.test(x.obs);
  var tone=x.statut?(STTONE[x.statut]||"none"):(n===0?"ok":"none");
  var obs=ras?'<span class="tl-ras">Rien à signaler</span>':'<span class="tl-obs">'+esc(x.obs)+'</span>';
  var pill=x.statut?'<span class="pill p-'+tone+'">'+esc(x.statut)+'</span>':'';
  return '<li class="t-'+tone+(n===0?' now':'')+'"><span class="tl-dot" aria-hidden="true"></span><div class="tl-card"><div class="tl-top"><span class="tl-date">'+esc(x.date||"Date ?")+'</span>'+(x.verif?'<span class="tl-who"><span class="ini">'+esc(initiales(x.verif))+'</span>'+esc(x.verif)+'</span>':'')+'</div>'+(pill?'<div style="margin-top:5px">'+pill+'</div>':'')+obs+'</div></li>';
 }).join("")+'</ol>';
}
function renderSheet(){
 var h='<div class="sheet-bg" id="sheet-bg"><div class="sheet'+(noAnim?' noanim':'')+'" role="dialog" aria-modal="true">';
 if(sheet.mode==="qr"){
  var nm=view==="home"?"l'accueil":grpById(view)?"la partie "+grpById(view).nom:"la section "+secById(curSid).nom;
  h+='<h3>Accès rapide</h3><div class="qrbox"><div class="qr" id="qr"></div><p>Ce QR code ouvre directement '+esc(nm)+'. Scannez-le avec l\'appareil photo du téléphone.</p><code>'+esc(qrUrl())+'</code></div><div class="actions"><span></span><button class="btn primary" id="s-close" type="button">Fermer</button></div>';
 } else if(sheet.mode==="pdf"){
  var sec=secById(curSid),d=cur(),fl=filtered(),nc=d.items.filter(function(i){return orderInfo(T,i,d).on;}).length;
  var epiT=T===TYPES.epi;
  h+='<h3>'+(epiT?'Fiche de vie en PDF':'Exporter en PDF')+'</h3><p class="help">'+(sec.parent?esc(grpById(sec.parent).nom)+' · ':'')+esc(sec.nom)+(admin.draft?', brouillon compris':'')+'.</p><div class="choices">';
  h+='<button type="button" class="choice" id="p-inv"><b>'+(epiT?'Fiche de vie complète':'Liste complète')+'</b><span>'+d.items.length+(epiT?' éléments avec n° de série, conformité et dernier contrôle':' lignes, regroupées')+(T.fields.some(function(x){return x.t==="results";})?', avec les résultats de chaque année':'')+(invOn()?', et la colonne « Pointé » de l\'inventaire en cours':'')+'.</span></button>';
  if(filtering()&&fl.length!==d.items.length)h+='<button type="button" class="choice" id="p-flt"><b>Seulement l\'affichage filtré</b><span>'+fl.length+' lignes correspondant à la recherche et aux filtres en cours.</span></button>';
  h+='<button type="button" class="choice" id="p-cmd"'+(nc?'':' disabled')+'><b>Liste à commander</b><span>'+(nc?nc+' ligne'+(nc>1?'s':'')+' avec références et note de commande.':'Aucun matériel à commander.')+'</span></button>';
  h+='</div>'+(sheet.err?'<div class="notice" style="margin-top:10px">'+esc(sheet.err)+'</div>':'')+(sheet.busy?'<p class="help" style="margin-top:10px">Préparation du PDF…</p>':'');
  h+='<div class="actions"><span></span><button class="btn" id="s-close" type="button">Fermer</button></div>';
 } else if(sheet.mode==="pdf-camp"){
  h+='<h3>PDF de la campagne</h3><p class="help">Préparation du PDF…</p>';
 } else if(sheet.mode==="view"){
  var vi=cur().items.filter(function(x){return x.id===sheet.id;})[0]||{};
  h+='<h3 class="vtitle">'+esc(titleText(vi))+'</h3>';
  if(T.status){var vo=stOpt(T,statusOf(vi));h+='<p><span class="pill p-'+vo[2]+'">'+esc(vo[1])+'</span></p>';}
  h+='<dl class="fiche">';
  T.fields.forEach(function(f){
   var v=vi[f.k];
   if(f.t==="results"){var ys=years().slice().reverse();if(!ys.length)return;
    h+='<dt>'+esc(f.l)+'</dt><dd><table class="hist">'+ys.map(function(y){var r=(v&&v[y])||"";return '<tr><th>'+y+'</th><td class="'+(r?'r-'+(RTONE[r]||"none"):'muted')+'">'+esc(r||"—")+'</td></tr>';}).join("")+'</table></dd>';return;}
   if(f.t==="flags"){if(!(v||[]).length)return;h+='<dt>'+esc(f.l)+'</dt><dd>'+(v||[]).map(flagLabel).map(esc).join(", ")+'</dd>';return;}
   if(f.t==="history"){if(!v||!v.length)return;h+='<dt class="full-dt">'+esc(f.l)+'</dt><dd class="full-dd">'+histHtml(v)+'</dd>';return;}
   if(f.t==="status"||v==null||v==="")return;
   if(f.t==="url"){h+='<dt>'+esc(f.l)+'</dt><dd><a href="'+esc(v)+'" target="_blank" rel="noopener">Ouvrir la fiche produit</a></dd>';return;}
   h+='<dt>'+esc(f.l)+'</dt><dd'+(f.mono?' class="mono"':'')+'>'+esc(v)+(f.unit&&/^[\d.,]+$/.test(String(v))?f.unit:"")+'</dd>';
  });
  var vo2=orderInfo(T,vi,cur());if(vo2.on)h+='<dt>À commander</dt><dd>'+esc(vo2.note||"Oui")+'</dd>';
  if(T.life){var LF=T.life(vi);if(LF)h+='<dt>Fin de vie</dt><dd class="r-'+LF.tone+'"><b>'+esc(LF.txt)+'</b><br><small>'+esc(LF.rule)+'</small></dd>';}
  if(vi.suivi&&vi.suivi.c){h+='<dt>Dernière campagne</dt><dd>'+esc(campLabelKey(vi.suivi.c))+' : '+esc(ETAPES[vi.suivi.e||""][0])+(vi.suivi.r?' ('+esc(vi.suivi.r)+')':'')+(vi.suivi.dest?' · envoyé à '+esc(vi.suivi.dest):'')+'</dd>';}
  if(vi.vu)h+='<dt>Vu pour la dernière fois</dt><dd>'+esc(frDate(vi.vu))+'</dd>';
  h+='</dl>'+(T===TYPES.vehicule?vehRemindHtml(vi,true):'')+(T.revalid?ctrlRemindHtml(vi,T):'')+'<div class="actions"><span></span><button class="btn primary" id="s-close" type="button">Fermer</button></div>';
} else if(sheet.mode==="identify"&&sheet.dom==="find"&&sheet.found){
  var fi=secItem(sheet.found.sid,sheet.found.id)||{},fsec=secById(sheet.found.sid)||{},fT=TYPES[fsec.type]||{};
  var fst=fT.status?stOpt(fT,statusOfT(fT,fi,secData(fsec.id))):null;
  var canReform=fsec.type==="epi"&&canEditSec(sheet.found.sid);
  h+='<h3>Élément trouvé</h3>';
  h+='<div class="foundcard"><div class="fc-name">'+esc(fi.designation||fi.description||"")+'</div><div class="fc-sub">'+esc(findIdText(fi)||"sans n°")+(fi.marque?' · '+esc(fi.marque):'')+(fi.cmu?' · CMU '+esc(fi.cmu):'')+(fi.ft?' · FT '+esc(fi.ft):'')+'</div>';
  h+='<div class="fc-range">'+(canReform?'À ranger dans':'Emplacement')+'</div><div class="fc-dest">'+esc(epiGroupLabel(fsec)+' · '+fsec.nom)+'</div>';
  if(fst)h+='<div class="fc-stat"><span class="pill p-'+fst[2]+'">'+esc(fst[1])+'</span>'+(fi.date_ctrl?'<span class="fc-ctrl">dernier contrôle : '+esc(fi.date_ctrl)+'</span>':'')+'</div>';
  if(sheet.reformMsg)h+='<div class="notice ok" style="margin-top:10px">'+esc(sheet.reformMsg)+'</div>';
  if(sheet.reformArm)h+='<div class="notice" style="margin-top:10px">L\'élément passera « Réformé » et sera marqué dans son historique. Touchez encore « Confirmer » pour valider.</div>';
  if(sheet.presentMsg)h+='<div class="notice ok" style="margin-top:10px">'+esc(sheet.presentMsg)+'</div>';
  h+='</div>';
  if(canEditSec(sheet.found.sid)&&(TYPES[fsec.type]&&!TYPES[fsec.type].noInventory))h+='<button class="btn primary" id="fc-present" type="button" style="width:100%;margin-top:10px">✓ Pointer « présent » à l\'inventaire</button>';
  h+='<div class="row fc-actions"><button class="btn" id="fc-open" type="button">Ouvrir la fiche</button>'+(canReform?'<button class="btn ok" id="fc-conform" type="button">Conforme</button><button class="btn danger'+(sheet.reformArm?' armed':'')+'" id="fc-reform" type="button">'+(sheet.reformArm?'Confirmer':'Réformer')+'</button>':'')+'</div>';
  h+='<button class="btn ghost full" id="fc-new" type="button" style="margin-top:10px;width:100%">Scanner / chercher un autre</button>';
  h+='<div class="actions"><span></span><button class="btn" id="s-close" type="button">Fermer</button></div>';
 } else if(sheet.mode==="identify"){
  var epi=sheet.dom==="find";
  h+='<h3>'+(epi?'Trouver un matériel'+(sheet.area?' — '+esc(sheet.area):''):'Réaliser un contrôle')+'</h3>';
  if(sheet.saved)h+='<div class="notice ok">Contrôle de « '+esc(sheet.saved)+' » enregistré. Scannez ou saisissez l\'outil suivant.</div>';
  if(sheet.okMsg)h+='<div class="notice ok">'+esc(sheet.okMsg)+'</div>';
  h+='<p class="help">'+(epi?'Scannez le code (Data Matrix ou QR), ou saisissez ce que vous lisez : n° de série ou ICB même partiel, et/ou le modèle et l\'année. En combinant ces indices, on retrouve le matériel et son emplacement.':'Posez l\'outil sur la table, puis scannez son QR code EALICO, ou saisissez son numéro ICB / référence frappée.')+'</p>';
  h+='<button type="button" class="btn primary ctrlbtn" id="id-scan">'+I.cam+(sheet.cam?'Arrêter la caméra':'Scanner avec l\'appareil photo')+'</button>';
  if(sheet.cam){
   if(sheet.frozen){
    h+='<div class="camwrap frozen"><img id="cam-still" src="'+sheet.frozen+'" alt="Image figée"><div class="camframe"></div>'+(sheet.camerr?'<div class="camerr">'+esc(sheet.camerr)+'</div>':'<div class="camhint">Image figée. Lisez le numéro et tapez-le dans le champ ci-dessous.</div>')+'</div>';
    h+='<button type="button" class="btn ghost cambtn2" id="id-unfreeze">'+I.cam+'Reprendre la caméra</button>';
   } else {
    h+='<div class="camwrap"><video id="cam-v" playsinline muted></video><div class="camframe"></div>'+(sheet.camerr?'<div class="camerr">'+esc(sheet.camerr)+'</div>':'<div class="camhint">Visez le code. S\'il ne se lit pas (étiquette tissu, gravure…), touchez « Figer l\'image » et recopiez le numéro.</div>')+'</div>';
    h+='<div class="row" style="gap:8px"><button type="button" class="btn cambtn2" id="id-torch" style="flex:0 0 auto">'+(sheet.torch?'🔦 Éteindre':'🔦 Lampe')+'</button><button type="button" class="btn cambtn2" id="id-freeze" style="flex:1">❄️ Figer pour recopier</button></div>';
   }
  }
  h+='<div class="field full"><label for="id-icb">'+(epi?'N° de série / ICB / modèle (même partiel)':'Numéro ICB / frappé')+'</label><input id="id-icb" class="digits" inputmode="text" autocapitalize="characters" autocorrect="off" autocomplete="off" spellcheck="false" value="'+esc(sheet.q||"")+'" placeholder="'+(epi?'Ex. : 416566, DIB1-0019, pur ann 2019…':'Ex. : DIB1-0019892 ou 8179')+'"></div>';
  if(epi){
   var re=scanSearch(sheet.scope,sheet.q||"");
   if((sheet.q||"").trim()){
    if(!re.length)h+='<div class="empty" style="padding:18px 0">Aucun élément trouvé pour « '+esc(sheet.q)+' ».</div>';
    else h+='<ul class="idres">'+re.slice(0,25).map(function(r){var sec=secById(r.sid),rT=TYPES[sec.type]||{};var st=rT.status?stOpt(rT,statusOfT(rT,r.i,secData(r.sid))):null;var det=[r.i.ref,r.i.cmu,r.i.fab].filter(Boolean).slice(0,2).join(" · ");return '<li><button type="button" class="idrow" data-dom="find" data-sid="'+r.sid+'" data-id="'+esc(r.i.id)+'"><span class="idr-main"><b>'+esc(r.i.designation||r.i.description||"")+(det?' <span class="idr-det">'+esc(det)+'</span>':'')+'</b><span class="idr-sub">'+esc((findIdText(r.i)||"sans n°")+" · "+epiGroupLabel(sec)+" · "+sec.nom)+'</span></span>'+(st?'<span class="pill p-'+st[2]+'">'+esc(st[1])+'</span>':'')+'</button></li>';}).join("")+'</ul>';
   }
  } else {
   var res2=upkSearch(sheet.q||"");
   if((sheet.q||"").trim()){
    if(!res2.length)h+='<div class="empty" style="padding:18px 0">Aucun outil trouvé pour « '+esc(sheet.q)+' ».</div>';
    else h+='<ul class="idres">'+res2.slice(0,15).map(function(r){var st=stOpt(TYPES.upk,r.i.statut);return '<li><button type="button" class="idrow" data-sid="'+r.sid+'" data-id="'+esc(r.i.id)+'"><span class="idr-main"><b>'+esc(r.i.designation)+'</b><span class="idr-sub">ICB '+esc(r.i.icb||"—")+(r.i.frappe?' · frappé '+esc(r.i.frappe):'')+(r.i.cable?' · '+esc(r.i.cable):'')+'</span></span><span class="pill p-'+st[2]+'">'+esc(st[1])+'</span></button></li>';}).join("")+'</ul>';
   }
  }
  h+='<div class="actions"><span></span><button class="btn" id="s-close" type="button">Fermer</button></div>';
 } else if(sheet.mode==="controle"){
  var csid=sheet.sid||curSid;
  var it=secItem(csid,sheet.id)||{};
  var qf=questFor(csid),a=sheet.ans||(sheet.ans={}),res=controlResult(csid,a);
  var CT=TYPES[(secById(csid)||{}).type]||T,hsL=CT.hsLabel||"Détruit";
  var detruit=a.__detruit==="OUI",repar=a.__repar==="OUI",statut=detruit?hsL:res.conforme?"Conforme":"Non conforme",tone=detruit?"off":res.conforme?"ok":"bad";
  h+='<h3 class="vtitle">Contrôle · '+esc(it.designation||"")+'</h3>';
  h+='<div class="cfid">'+(it.icb?'ICB <span class="mono">'+esc(it.icb)+'</span> · ':'')+(it.cable?esc(it.cable):'')+'</div>';
  h+='<div class="fgrid"><div class="field"><label for="cf-date">Date du contrôle</label><input id="cf-date" value="'+esc(a.__date||frToday())+'" placeholder="jj/mm/aaaa"></div><div class="field"><label for="cf-verif">Vérificateur</label><input id="cf-verif" value="'+esc(a.__verif||lsGet(VKEY)||"")+'" placeholder="Nom" autocapitalize="words"></div></div>';
  h+='<ol class="qlist">';
  qf.items.forEach(function(q){
   if(q.type==="text"){h+='<li class="qrow"><div class="qlab">'+esc(q.q)+'</div><input class="qtext" data-q="'+q.id+'" value="'+esc(a[q.id]||"")+'"></li>';return;}
   if(q.type==="action"){var on=a[q.id]==="OUI";h+='<li class="qrow"><label class="cb big"><input type="checkbox" data-act="'+q.id+'"'+(on?" checked":"")+'> '+esc(q.q)+'</label></li>';return;}
   var av=a[q.id]||"",bad=av&&av!==q.good;
   h+='<li class="qrow'+(bad?" bad":av?" good":"")+'"><div class="qlab">'+esc(q.q)+'</div><div class="seg" role="group">'+["OUI","NON"].map(function(o){var sel=av===o,cls=sel?(o===q.good?"on-ok":"on-bad"):"";return '<button type="button" class="segb '+cls+'" data-q="'+q.id+'" data-v="'+o+'">'+o+'</button>';}).join("")+'</div>';
   if(q.rep&&bad){var rv=a[q.id+"_rep"]||"";h+='<div class="qrep"><span>'+esc(q.rep)+'</span><div class="seg">'+["OUI","NON"].map(function(o){var sel=rv===o;return '<button type="button" class="segb '+(sel?(o==="OUI"?"on-ok":"on-bad"):"")+'" data-q="'+q.id+'_rep" data-v="'+o+'">'+o+'</button>';}).join("")+'</div></div>';}
   h+='</li>';
  });
  h+='</ol>';
  h+='<div class="field full"><label for="cf-obs">Observations</label><textarea id="cf-obs" placeholder="RAS si rien à signaler">'+esc(a.__obs||"")+'</textarea></div>';
  h+='<div class="verdict v-'+tone+'">'+(detruit?"Matériel "+hsL.toLowerCase():res.conforme?"Conforme — bon pour le service":"NON CONFORME — NE PAS UTILISER")+'</div>';
  if(!res.conforme&&!detruit){h+='<div class="notice">À faire : attacher une étiquette rouge « NON CONFORME, NE PAS UTILISER ».'+(CT===TYPES.upk?' Pour une mâchoire, les 2 pièces appairées doivent être éliminées.':'')+'</div>';
   h+='<div class="row"><label class="cb"><input type="checkbox" data-opt="__repar"'+(repar?" checked":"")+'> Envoyé en entreprise agréée (réparation)</label></div><div class="row"><label class="cb"><input type="checkbox" data-opt="__detruit"'+(detruit?" checked":"")+'> Matériel '+esc(hsL.toLowerCase())+'</label></div>';}
  h+='<div class="actions"><button class="btn" id="s-close" type="button">Annuler</button><button class="btn primary" id="cf-save" type="button">Enregistrer le contrôle</button></div>';
 } else if(sheet.mode==="releve"){
  var rit=cur().items.filter(function(x){return x.id===sheet.id;})[0]||{};var ru=rit.unite==="h"?"heures":"km";
  h+='<h3>Relevé du compteur</h3><p class="help"><b>'+esc(rit.nom||"")+'</b>'+(rit.immat?' · '+esc(rit.immat):'')+'<br>Compteur actuel : '+esc((rit.compteur!==""&&rit.compteur!=null?rit.compteur+" ":"—"))+(rit.compteur!==""&&rit.compteur!=null?ru:'')+'. Saisis le relevé de ce mois ('+frMonth()+').</p>';
  h+='<form id="f-releve"><div class="field full"><label for="rv-val">Nouveau relevé ('+esc(ru)+')</label><input id="rv-val" type="number" inputmode="numeric" required value=""></div><div class="actions"><button class="btn" id="s-close" type="button">Annuler</button><button class="btn primary" type="submit">Enregistrer le relevé</button></div></form>';
 } else if(sheet.mode==="login"){
  h+='<h3>Accès admin</h3><p class="help">Collez votre <b>clé perso</b> (reçue par SMS) ou la clé GitHub admin. Elle reste enregistrée sur ce téléphone uniquement.<br>Pour une <b>démonstration</b> sans rien enregistrer, saisissez&nbsp;: <span class="mono">demo-eel</span></p><form id="f-login"><div class="field"><label for="l-token">Clé GitHub</label><input id="l-token" type="password" autocomplete="off" spellcheck="false" required></div>'+(sheet.err?'<div class="notice" style="margin-top:10px">'+esc(sheet.err)+'</div>':'')+'<div class="actions"><button class="btn" id="s-close" type="button">Annuler</button><button class="btn primary" type="submit"'+(sheet.busy?' disabled':'')+'>'+(sheet.busy?'Vérification…':'Valider')+'</button></div></form>';
 } else if(sheet.mode==="cfg"){
  var cfg=cur().config;
  h+='<h3>Réglages</h3><div class="fgrid"><div class="field full"><label for="c-inv">Date du dernier inventaire</label><input id="c-inv" value="'+esc(cfg.inventaire)+'" placeholder="21/10/2026"></div>';
  if(secById(curSid).type==="conteneur")h+='<div class="field full"><label for="c-ref">Référence du container</label><input id="c-ref" class="digits" value="'+esc(cfg.ref||"")+'"></div><div class="field"><label for="c-taille">Taille</label><input id="c-taille" value="'+esc(cfg.taille||"")+'" placeholder="10 pieds"></div><div class="field"><label for="c-poids">Poids / charge</label><input id="c-poids" value="'+esc(cfg.poids||"")+'" placeholder="6 t"></div><div class="field full"><label for="c-eq">Équipement du container (une ligne par élément)</label><textarea id="c-eq">'+esc((cfg.equipement||[]).join("\n"))+'</textarea></div>';
  h+='</div>';
  h+='<div class="actions"><button class="btn" id="s-close" type="button">Annuler</button><button class="btn primary" id="c-save" type="button">Valider</button></div>';
 } else {
  var it=sheet.mode==="add"?(sheet.seed||defaults()):(cur().items.filter(function(x){return x.id===sheet.id;})[0]||{});
  h+='<h3>'+(sheet.mode==="add"?"Ajouter":"Modifier")+'</h3>';
  if(T===TYPES.upk&&sheet.mode==="edit")h+='<button type="button" class="btn primary ctrlbtn" id="b-controle">'+I.check+'Réaliser un contrôle</button>';
  if(T===TYPES.vehicule&&sheet.mode==="edit"){
   var ctD=sheet.done==="ct",enD=sheet.done==="ent";
   h+='<div class="vehacts"><button type="button" class="btn primary ctrlbtn" id="b-releve">'+I.check+'Nouveau relevé (compteur)</button>'
    +'<button type="button" class="btn ctrlbtn '+(ctD?'done':'ok')+'" id="b-ctok">'+I.check+(ctD?esc(sheet.doneMsg||"CT fait ✓"):'CT fait')+'</button>'
    +'<button type="button" class="btn ctrlbtn '+(enD?'done':'ok')+'" id="b-entok">'+I.check+(enD?esc(sheet.doneMsg||"Entretien fait ✓"):'Entretien fait')+'</button></div>';
   h+=vehRemindHtml(it,true);
  }
  if(T===TYPES.maltcc&&sheet.mode==="edit"){var vfD=sheet.done==="verif";
   h+='<button type="button" class="btn ctrlbtn '+(vfD?'done':'ok')+'" id="b-verif">'+I.check+(vfD?esc(sheet.doneMsg||"Vérifié ✓"):'Vérifié aujourd\'hui')+'</button>';
   h+=ctrlRemindHtml(it,T);}
  if(T===TYPES.epi&&sheet.mode==="edit")h+=epiMoveHtml(curSid);
  h+='<form id="f-item"><div class="fgrid">';
  h+=T.fields.map(function(f){return formField(f,it);}).join("");
  if(!T.noCmd)h+='<div class="field full cmdbox"><label class="cb"><input type="checkbox" id="f-commander"'+(it.commander?' checked':'')+'> À commander</label><input id="f-cmd_note" value="'+esc(it.cmd_note)+'" placeholder="Ex. : 2 unités, remplacer la lame…" aria-label="Note de commande"></div>';
  h+='</div>'+T.fields.filter(function(f){return f.dl;}).map(function(f){
    if(T===TYPES.epi&&f.k==="designation")return dl("dl-"+f.k,EPICAT.map(function(c){return c.des;}));
    if(T===TYPES.epi&&f.k==="norme")return dl("dl-"+f.k,EPICAT.map(function(c){return c.norme;}).filter(function(v,i,a){return a.indexOf(v)===i;}));
    return dl("dl-"+f.k,uniq(f.k));}).join("");
  h+='<div class="actions"><div class="row">';
  if(sheet.mode==="edit")h+='<button class="btn danger'+(sheet.armed?' armed':'')+'" id="s-del" type="button">'+(sheet.armed?'Confirmer la suppression':'Supprimer')+'</button><button class="btn" id="s-dup" type="button">Dupliquer</button>';
  h+='</div><div class="row"><button class="btn" id="s-close" type="button">Annuler</button><button class="btn" type="submit" id="s-next">Enregistrer et suivant</button><button class="btn primary" type="submit">Enregistrer</button></div></div></form>';
 }
 return h+'</div></div>';
}
function defaults(){var o={};T.fields.forEach(function(f){o[f.k]=f.t==="flags"?[]:f.t==="results"?{}:(f.def!=null?f.def:"");});if(T.status&&T.status.key)o[T.status.key]=T.status.def||"";return o;}
function readForm(){
 var o={};
 T.fields.forEach(function(f){
  if(f.t==="flags"){o[f.k]=[].slice.call(document.querySelectorAll('input[data-flag="'+f.k+'"]:checked')).map(function(x){return x.value;});return;}
  if(f.t==="history"){return;}
  if(f.t==="results"){var r={};[].slice.call(document.querySelectorAll('select[data-res]')).forEach(function(s){if(s.value)r[s.dataset.res]=s.value;});o[f.k]=r;return;}
  var e=document.getElementById("f-"+f.k),v=e?e.value.trim():"";
  if(f.t==="num"&&v!==""){var n=Number(v.replace(",","."));v=isNaN(n)?v:n;}
  else if(f.k==="qte"&&v!==""&&!isNaN(Number(v)))v=Number(v);
  o[f.k]=v;
 });
 var cmd=document.getElementById("f-commander");
 if(cmd&&cmd.checked){o.commander=true;o.cmd_note=(document.getElementById("f-cmd_note").value||"").trim();}
 return o;
}
function newId(){
 var sc=secById(curSid),max=0;cur().items.concat(DATA.items).forEach(function(i){var n=parseInt(String(i.id).replace(/\D/g,""),10);if(n>max)max=n;});
 return sc.pre+String(max+1).padStart(3,"0");
}
function newIdIn(sid){var sc=secById(sid),s=store[sid],base=(s.draft||s.DATA),max=0;(base?base.items:[]).concat(s.DATA?s.DATA.items:[]).forEach(function(i){var n=parseInt(String(i.id).replace(/\D/g,""),10);if(n>max)max=n;});return sc.pre+String(max+1).padStart(3,"0");}
function epiGroupLabel(sec){var g=grpById(sec.parent),gp=g&&g.parent?grpById(g.parent):null;return (gp?gp.nom+" · ":"")+(g?g.nom:"");}
function epiMoveHtml(curId){
 var opts=SECTIONS.filter(function(s){return s.type==="epi"&&s.id!==curId;});
 if(!opts.length)return "";
 opts.sort(function(a,b){return (epiGroupLabel(a)+a.nom).localeCompare(epiGroupLabel(b)+b.nom);});
 return '<div class="field full movebox"><label for="f-move">Ranger dans…</label><select id="f-move"><option value="">— Laisser dans « '+esc((secById(curId)||{}).nom||"")+' » —</option>'+opts.map(function(s){return '<option value="'+s.id+'">'+esc(epiGroupLabel(s)+" · "+s.nom)+'</option>';}).join("")+'</select></div>';
}
function moveItemInto(tgt,f){
 var s=store[tgt];if(!s.DATA)return false;
 if(!s.draft)s.draft=clone(s.DATA);
 var nf=clone(f);nf.id=newIdIn(tgt);
 s.draft.items.push(nf);sortItems(s.draft.items);s.draft.config.maj=today();
 lsSet(keysFor(tgt).d,diffCount(s.DATA,s.draft)?JSON.stringify(s.draft):null);
 return true;
}
function drawQR(){
 var box=document.getElementById("qr");if(!box)return;
 if(typeof qrcode!=="function"){box.innerHTML='<p style="color:#333;margin:0">Le générateur de QR code n\'a pas pu se charger.</p>';return;}
 try{var q=qrcode(0,"M");q.addData(qrUrl());q.make();box.innerHTML=q.createSvgTag({cellSize:6,margin:0,scalable:true});}catch(e){box.textContent="QR indisponible";}
}

/* ---------- PDF ---------- */
var PDF_LIBS=["https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js","https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js"];
var pdfReady=null;
function loadScript(src){return new Promise(function(res,rej){var s=document.createElement("script");s.src=src;s.onload=res;s.onerror=function(){rej(new Error("load"));};document.head.appendChild(s);});}
function loadPdf(){if(!pdfReady)pdfReady=loadScript(PDF_LIBS[0]).then(function(){return loadScript(PDF_LIBS[1]);}).catch(function(e){pdfReady=null;throw e;});return pdfReady;}
function pdfSafe(s){return String(s==null?"":s).replace(/[  ]/g," ").replace(/[^\x00-\xFFŒœŠšŸŽžƒˆ˜–—‘’‚“”„†‡•…‰‹›€™]/g,"?");}
var PTONE={ok:[31,122,77],warn:[154,91,0],bad:[180,35,24],off:[95,107,119],out:[29,78,137],none:[95,107,119]};
function exportPdf(kind){
 var sec=secById(curSid),d=cur(),withInv=invOn()&&kind!=="cmd";
 sheet.busy=true;sheet.err="";render();
 loadPdf().then(function(){
  var J=window.jspdf.jsPDF,doc=new J({orientation:"landscape",unit:"mm",format:"a4"});
  var W=doc.internal.pageSize.getWidth();
  var items=(kind==="flt"?filtered():d.items).slice();sortItems(items);
  if(kind==="cmd")items=items.filter(function(i){return orderInfo(T,i,d).on;});
  doc.setFillColor(242,194,48);doc.rect(0,0,W,4,"F");
  doc.setFont("helvetica","bold");doc.setFontSize(18);doc.setTextColor(20,32,43);
  var title=(kind==="cmd"?"Matériel à commander – ":(T===TYPES.epi?"Fiche de vie – ":"Inventaire – "))+(sec.parent?grpById(sec.parent).nom+" · ":"")+sec.nom;
  doc.text(pdfSafe(title),14,16);
  doc.setFont("helvetica","normal");doc.setFontSize(9.5);doc.setTextColor(86,99,112);
  var line="Édité le "+frToday()+"  ·  "+items.length+" ligne"+(items.length>1?"s":"");
  if(kind!=="cmd"){
   if(d.config.inventaire)line+="  ·  Dernier inventaire : "+d.config.inventaire;
   if(T.status){var c={};items.forEach(function(i){var s=stOpt(T,statusOf(i))[1];c[s]=(c[s]||0)+1;});line+="  ·  "+Object.keys(c).map(function(k){return k+" : "+c[k];}).join("  ·  ");}
   if(kind==="flt"){var fx=[];if(ui.q)fx.push("recherche « "+ui.q+" »");for(var k in ui.f)if(ui.f[k]){if(k.indexOf("$miss_")===0){fx.push("ICB à saisir");continue;}var fd=fieldBy(k);fx.push((fd?fd.l:k)+" : "+(fd&&fd.t==="flags"?flagLabel(ui.f[k]):ui.f[k]==="$empty"?"vide":ui.f[k]));}
    if(ui.rv)fx.push("résultat "+(ui.ry||years().slice(-1)[0])+" : "+(ui.rv==="$empty"?"aucun":ui.rv));if(ui.st!=="all")fx.push("état : "+(ui.st==="$cmd"?"à commander":stOpt(T,ui.st)[1]));
    if(fx.length)line+="  ·  Filtre : "+fx.join(", ");}
   if(withInv){var st=invStats();line+="  ·  Inventaire en cours : "+st.s+"/"+st.n+" pointées";}
  }
  doc.text(doc.splitTextToSize(pdfSafe(line),W-28),14,22);
  var cols=[];
  if(kind==="cmd"){
   cols.push({h:"Désignation",w:62,g:function(i){return titleText(i)+(T.group&&T.group!==T.title[0]&&groupOf(i)?" ("+groupOf(i)+")":"");}});
   T.fields.forEach(function(f){if(/ref|icb|ft|carac|taille/.test(f.k)&&f.k!==T.title[0]&&f.k!==T.title[1])cols.push({h:f.l,w:26,g:function(i){return i[f.k];}});});
   if(T.qty)cols.push({h:"Quantité",w:16,g:function(i){return T.qty(i);}});
   cols.push({h:"À commander",w:T.fields.some(function(f){return f.k==="lien";})?30:0,g:function(i){return orderInfo(T,i,d).note||"—";}});
   if(T.fields.some(function(f){return f.k==="lien";}))cols.push({h:"Lien",w:0,g:function(i){return i.lien||"";},small:1});
  } else {
   T.pdf.forEach(function(p){
    var k=p[0];
    if(k==="$years"){years().forEach(function(y){cols.push({h:String(y),w:15.5,g:function(i){return (i.res&&i.res[y])||"";},res:1});});return;}
    if(k==="$status")cols.push({h:p[1],w:p[2],g:function(i){return stOpt(T,statusOf(i))[1];},st:1});
    else if(k==="$flags")cols.push({h:p[1],w:p[2],g:function(i){return (i.ctrl||[]).map(flagLabel).join(", ");}});
    else if(k==="$life")cols.push({h:p[1],w:p[2],g:function(i){var L=T.life(i);return L?L.txt:"";},life:1});
    else if(k==="$miss")cols.push({h:p[1],w:p[2],g:function(i){var m=Number(i.qte_init)-Number(i.qte);return i.qte===""||i.qte_init===""||isNaN(m)||m<=0?"":String(m);}});
    else if(k==="$com")cols.push({h:p[1],w:0,g:function(i){var c=i.commentaire||"",o=orderInfo(T,i,d);if(o.on)c=(c?c+" · ":"")+"À commander"+(o.note?" : "+o.note:"");if(i.vu)c=(c?c+" · ":"")+"Vu le "+frDate(i.vu);return c;}});
    else cols.push({h:p[1],w:p[2],g:function(i){return i[k];}});
   });
   if(withInv)cols.push({h:"Pointé",w:13,g:function(i){return INV.seen[i.id]?"Oui":"";}});
  }
  var head=[cols.map(function(c){return pdfSafe(c.h);})],body=[],lastG=null;
  items.forEach(function(i){
   var g=groupOf(i);
   if(T.group&&g!==lastG&&kind!=="cmd"){body.push([{content:pdfSafe(g.toUpperCase()),colSpan:cols.length,styles:{fillColor:[230,234,238],fontStyle:"bold",textColor:[20,32,43]}}]);lastG=g;}
   var row=cols.map(function(c){var v=c.g(i);return pdfSafe(v==null?"":v);});
   row._i=i;body.push(row);
  });
  var cs={};cols.forEach(function(c,n){cs[n]={};if(c.w)cs[n].cellWidth=c.w;if(c.small)cs[n].fontSize=6.5;});
  doc.autoTable({head:head,body:body,startY:28,margin:{left:10,right:10,bottom:14},theme:"grid",
   styles:{font:"helvetica",fontSize:7.6,cellPadding:1.4,lineColor:[211,218,225],lineWidth:0.2,textColor:[20,32,43],overflow:"linebreak"},
   headStyles:{fillColor:[20,32,43],textColor:[255,255,255],fontStyle:"bold",fontSize:7.6},
   columnStyles:cs,
   didParseCell:function(data){
    if(data.section!=="body"||!data.row.raw||!data.row.raw._i)return;var c=cols[data.column.index];if(!c)return;
    if(c.st){var tn=toneOf(T,statusOf(data.row.raw._i));data.cell.styles.textColor=PTONE[tn];data.cell.styles.fontStyle="bold";}
    if(c.life){var L=T.life(data.row.raw._i);if(L){data.cell.styles.textColor=PTONE[L.tone];if(L.tone!=="ok")data.cell.styles.fontStyle="bold";}}
    if(c.res){var v=data.cell.raw;if(v){data.cell.styles.textColor=PTONE[RTONE[v]||"none"];if(RTONE[v]!=="ok")data.cell.styles.fontStyle="bold";}}
   },
   didDrawPage:function(){doc.setFontSize(8);doc.setTextColor(86,99,112);doc.text(pdfSafe(sec.nom+" · page "+doc.internal.getNumberOfPages()),W-10,doc.internal.pageSize.getHeight()-7,{align:"right"});}
  });
  doc.save((kind==="cmd"?"a-commander-":"inventaire-")+sec.id+(kind==="flt"?"-filtre":"")+"-"+today()+".pdf");
  sheet=null;render();
 }).catch(function(){if(sheet){sheet.busy=false;sheet.err="Le PDF n'a pas pu être créé. Vérifiez la connexion internet et réessayez.";render();}});
}

/* ---------- GitHub ---------- */
function apiUrl(path){return "https://api.github.com/repos/"+REPO.owner+"/"+REPO.repo+"/contents/"+path;}
function gh(method,body,path){
 var o={method:method,headers:{"Accept":"application/vnd.github+json","Authorization":"Bearer "+admin.token,"X-GitHub-Api-Version":"2022-11-28"},cache:"no-store"};
 if(body){o.headers["Content-Type"]="application/json";o.body=JSON.stringify(body);}
 return fetch(apiUrl(path||REPO.path)+(method==="GET"?"?ref="+REPO.branch+"&t="+Date.now():""),o).then(function(r){
  return r.json().catch(function(){return {};}).then(function(j){if(!r.ok){var e=new Error(j.message||("HTTP "+r.status));e.status=r.status;throw e;}return j;});
 });
}
function b64decode(s){var bin=atob(s.replace(/\n/g,""));var bytes=new Uint8Array(bin.length);for(var i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);return new TextDecoder().decode(bytes);}
function b64encode(str){var bytes=new TextEncoder().encode(str),bin="";for(var i=0;i<bytes.length;i+=0x8000)bin+=String.fromCharCode.apply(null,bytes.subarray(i,i+0x8000));return btoa(bin);}
function ghErr(e){
 if(e.status===401)return "Clé GitHub refusée ou expirée. Retirez-la et entrez-en une nouvelle.";
 if(e.status===403)return "Cette clé n'a pas le droit de modifier le dépôt electroportatif (vérifiez « Contents : Read and write »).";
 if(e.status===409)return "La liste a été modifiée par quelqu'un d'autre entre-temps. Rechargez la page (votre brouillon est gardé) puis publiez à nouveau.";
 return "La publication a échoué ("+e.message+"). Vérifiez la connexion et réessayez.";
}
function serialize(state){
 var lines=state.items.map(function(i){return "  "+JSON.stringify(i);});
 return '{\n"config":'+JSON.stringify(state.config)+',\n"items":[\n'+lines.join(",\n")+'\n]}\n';
}
function publishSec(sid){
 var s=store[sid],sec=secById(sid),state=clone(s.draft),n=diffCount(s.DATA,s.draft),path=BASE+sec.file;
 state.config.maj=today();
 return gh("GET",null,path).then(function(remote){
  if(s.SHA&&remote.sha!==s.SHA){var e=new Error("conflict");e.status=409;throw e;}
  return remote.sha;
 },function(e){if(e.status===404&&!s.SHA)return null;throw e;}).then(function(sha){
  var body={message:sec.nom+" : mise à jour ("+n+" modification"+(n>1?"s":"")+")",content:b64encode(serialize(state)),branch:REPO.branch};
  if(sha)body.sha=sha;
  return gh("PUT",body,path);
 }).then(function(res){s.DATA=state;s.SHA=res&&res.content?res.content.sha:null;s.draft=null;lsSet(keysFor(sid).d,null);});
}
function pendingSecs(){return SECTIONS.filter(function(sc){var st=store[sc.id];return st.draft&&diffCount(st.DATA,st.draft);});}
function publishAll(){
 if(admin.demo){admin.ok="Mode démonstration : les modifications ne sont pas enregistrées. Touchez « Annuler tout » pour repartir à zéro.";render();return;}
 if(admin.busy)return;saveCtx();
 var list=pendingSecs();if(!list.length)return;
 admin.busy=true;admin.msg="";admin.ok="";render();
 list.reduce(function(pr,sc){return pr.then(function(){return publishSec(sc.id);});},Promise.resolve()).then(function(){
  admin.busy=false;admin.ok="Publié. L'équipe verra la mise à jour d'ici une minute environ.";
  if(curSid){var st=store[curSid];DATA=st.DATA;SHA=st.SHA;admin.draft=st.draft;}
  render();
 }).catch(function(e){admin.busy=false;admin.msg=ghErr(e);if(curSid){var st=store[curSid];DATA=st.DATA;SHA=st.SHA;admin.draft=st.draft;}render();});
}
function publish(){
 if(admin.demo){admin.ok="Mode démonstration : les modifications ne sont pas enregistrées. Touchez « Annuler tout » pour repartir à zéro.";render();return;}
 if(!admin.draft||admin.busy)return;
 var sec=secById(curSid);
 admin.busy=true;admin.msg="";admin.ok="";render();
 var state=clone(admin.draft);state.config.maj=today();
 var n=changeCount();
 gh("GET").then(function(remote){
  if(SHA&&remote.sha!==SHA){var e=new Error("conflict");e.status=409;throw e;}
  return remote.sha;
 },function(e){if(e.status===404&&!SHA)return null;throw e;}).then(function(sha){
  var body={message:sec.nom+" : mise à jour ("+n+" modification"+(n>1?"s":"")+")",content:b64encode(serialize(state)),branch:REPO.branch};
  if(sha)body.sha=sha;
  return gh("PUT",body);
 }).then(function(res){
  DATA=state;SHA=res&&res.content?res.content.sha:null;
  admin.draft=null;lsSet(DKEY,null);admin.busy=false;
  admin.ok="Publié. L'équipe verra la mise à jour d'ici une minute environ.";
  saveCtx();render();
 }).catch(function(e){admin.busy=false;admin.msg=ghErr(e);render();});
}
function login(token){
 token=String(token||"").trim();
 if(token===DEMOKEY){admin.demo=true;admin.token="";admin.scope=null;admin.name="";admin.on=true;sheet=null;admin.msg="";admin.ok="Mode démonstration : vous pouvez tout essayer (ajouter, modifier, contrôler). Rien n'est enregistré ni envoyé à l'équipe.";loadAll();return;}
 var sep=token.indexOf("~"),pass=(sep>=0?token.slice(0,sep):token).trim().toLowerCase(),ght=sep>=0?token.slice(sep+1).trim():"";
 var K=KEYS[pass];
 if(K){
  admin.name=K.nom;admin.scope=K.scope.slice();lsSet(VKEY,K.nom);
  if(!K.scope.length){admin.demo=true;admin.token="";admin.on=true;sheet=null;admin.msg="";admin.ok="Bonjour "+K.nom+" — accès consultation : vous pouvez tout voir et scanner, aucune modification possible.";loadAll();return;}
  if(!ght){admin.scope=null;admin.name="";sheet.err="Cette clé ne contient pas le jeton de publication. Demandez à Alexis de vous renvoyer la clé complète.";render();return;}
  sheet.busy=true;sheet.err="";admin.token=ght;render();
  gh("GET",null,BASE+SECTIONS[0].file).then(function(){
   lsSet(TKEY,token);admin.on=true;sheet=null;admin.ok="Bonjour "+K.nom+" — vous pouvez modifier : "+scopeLabel(K.scope)+". Le reste est en consultation.";loadAll();
  }).catch(function(e){
   admin.token="";admin.scope=null;admin.name="";sheet.busy=false;
   sheet.err=e.status===401?"Clé refusée par GitHub. Vérifiez qu'elle a été copiée en entier.":(e.status===403||e.status===404)?"Cette clé n'a pas accès au dépôt.":"Vérification impossible ("+e.message+").";
   render();
  });
  return;
 }
 sheet.busy=true;sheet.err="";render();
 admin.token=token;admin.scope=null;admin.name="Admin";
 gh("GET",null,BASE+SECTIONS[0].file).then(function(){
  lsSet(TKEY,token);admin.on=true;sheet=null;loadAll();
 }).catch(function(e){
  admin.token="";admin.scope=null;admin.name="";sheet.busy=false;
  sheet.err=e.status===401?"Clé refusée par GitHub. Vérifiez que vous l'avez copiée en entier.":(e.status===403||e.status===404)?"Cette clé n'a pas accès au dépôt electroportatif.":"Vérification impossible ("+e.message+").";
  render();
 });
}
function restoreDraftFor(sid){
 var s=store[sid],raw=lsGet(keysFor(sid).d);if(!raw||!s.DATA)return;
 try{var d=JSON.parse(raw);if(d&&d.items&&d.config){if(diffCount(s.DATA,d))s.draft=d;else lsSet(keysFor(sid).d,null);}}catch(e){}
}


/* ---------- campagne de contrôle ---------- */
var CTYPES=[["labo","Labo"],["ldv","Personne qualifiée (LDV)"],["apave","APAVE"],["visuel","Examen visuel"],["metro","Labo métrologie"],["volontaire","Contrôle volontaire"]];
var CAMP_SECS=["tst-materiel","tst-levage"];
var ETAPES={"":["À charger","none"],camion:["Dans le camion","out"],atelier:["Revenu à l'atelier","ok"],reparation:["En réparation","warn"],repare:["Réparé, revenu à l'atelier","ok"],reforme:["Réformé","off"]};
function ctLabel(k){var o=CTYPES.filter(function(x){return x[0]===k;})[0];return o?o[1]:k;}
function campData(){var s=store.campagnes;return s&&(s.draft||s.DATA);}
function campActive(){var d=campData();return d&&d.config.active||null;}
function campKey(a){return a.annee+"-"+a.type;}
function campLabelKey(k){var m=/^(\d+)-(.+)$/.exec(k||"");return m?ctLabel(m[2])+" "+m[1]:k;}
function sdata(sid){var s=store[sid];return s&&(s.draft||s.DATA);}
function campItems(a){
 var key=campKey(a),out=[];
 CAMP_SECS.forEach(function(sid){var d=sdata(sid);if(!d)return;d.items.forEach(function(i){
  if((i.ctrl||[]).indexOf(a.type)>-1||(i.suivi&&i.suivi.c===key))out.push({sid:sid,i:i,e:(i.suivi&&i.suivi.c===key)?(i.suivi.e||""):""});});});
 out.sort(function(x,y){return natCmp(x.i.description||"",y.i.description||"")||natCmp(x.i.icb||"",y.i.icb||"");});
 return out;
}
function editSec(sid,fnItems,fnCfg){
 var s=store[sid];if(!s.DATA)return;if(!s.draft)s.draft=clone(s.DATA);
 if(fnItems)fnItems(s.draft);if(fnCfg)fnCfg(s.draft.config);
 s.draft.config.maj=today();lsSet(keysFor(sid).d,diffCount(s.DATA,s.draft)?JSON.stringify(s.draft):null);
}
function campEdit(sid,id,fn){
 var a=campActive();if(!a)return;var key=campKey(a);
 editSec(sid,function(d){var it=d.items.filter(function(x){return x.id===id;})[0];if(!it)return;if(!it.suivi||it.suivi.c!==key)it.suivi={c:key,e:""};fn(it);});
}
function campLoad(sid,id){
 campEdit(sid,id,function(i){if(i.suivi.e===""){i.suivi.e="camion";i.suivi.dc=today();}else if(i.suivi.e==="camion"&&!i.suivi.r){i.suivi.e="";delete i.suivi.dc;}});
 render();var b=document.querySelector('[data-load="'+CSS.escape(id)+'"][data-sid="'+sid+'"]');if(b)b.focus();
}
function campResult(sid,id,val){
 var a=campActive();if(!a)return;
 campEdit(sid,id,function(i){
  i.suivi.r=val;i.suivi.dr=val?today():"";
  var e=i.suivi.e||"camion";
  if(!val)e="camion";
  else if(val==="Conforme"||val==="Non présenté")e="atelier";
  else if(val==="Réformé"||val==="Réforme définitive")e="reforme";
  else if(val==="À faire réparer"||val==="À envoyer au SERECT")e="reparation";
  i.suivi.e=e;
  if(sid==="tst-materiel"){i.res=i.res||{};if(val)i.res[String(a.annee)]=val;else delete i.res[String(a.annee)];}
  if(sid==="tst-levage"){i.res_vol=val;i.date_ctrl=val?frToday():i.date_ctrl;var mp={"Conforme":"Conforme","Réformé":"Réformé","Réforme définitive":"Réformé","À faire réparer":"À réparer","À envoyer au SERECT":"À réparer"};if(mp[val])i.statut=mp[val];}
 });
 if(sid==="tst-materiel")editSec(sid,null,function(c){c.years=c.years||[];if(c.years.indexOf(a.annee)<0){c.years.push(a.annee);c.years.sort();}});
}
function campStart(){
 var y=parseInt(document.getElementById("c-annee").value,10),tp=document.getElementById("c-type").value;
 if(!y||!tp)return;
 editSec("campagnes",null,function(c){c.active={annee:y,type:tp,debut:today()};});
 ui.ct="charger";admin.ok="";render();
}
function campClose(){
 var a=campActive();if(!a)return;var its=campItems(a),c={};its.forEach(function(x){c[x.e]=(c[x.e]||0)+1;});
 editSec("campagnes",null,function(cf){cf.historique=cf.historique||[];cf.historique.unshift({annee:a.annee,type:a.type,debut:a.debut,fin:today(),total:its.length,bilan:c});cf.active=null;});
 admin.arm="";admin.ok="Campagne clôturée. Touchez « Publier » pour l'enregistrer.";render();
}
function campCounts(its){var c={"":0,camion:0,atelier:0,reparation:0,repare:0,reforme:0};its.forEach(function(x){c[x.e]=(c[x.e]||0)+1;});return c;}
function campTile(){
 var a=campActive(),h='<button type="button" class="tile tile-camp" data-sec="campagne"><span class="t-name">Campagne de contrôle</span>';
 if(!campData())h+='<span class="t-sub">Chargement…</span>';
 else if(!a)h+='<span class="t-sub">Aucune campagne en cours · chargement du camion, résultats, réparations</span>';
 else{var its=campItems(a),c=campCounts(its),ch=its.length-c[""];
  h+='<span class="t-big"><b>'+ch+'</b> chargés / '+its.length+'</span><span class="t-sub">'+esc(ctLabel(a.type))+' '+a.annee+' · lancée le '+esc(frDate(a.debut))+'</span><span class="t-tags">';
  if(c.camion)h+='<span class="pill p-out">'+c.camion+' dans le camion</span>';
  if(c.reparation)h+='<span class="pill p-warn">'+c.reparation+' en réparation</span>';
  h+='</span>';}
 return h+'<span class="t-go" aria-hidden="true">'+I.arrow+'</span></button>';
}
function pubBar(){
 var n=0;SECTIONS.forEach(function(sc){var st=store[sc.id];if(st.draft)n+=diffCount(st.DATA,st.draft);});
 if(!admin.on||!n)return "";
 return '<div class="spacer"></div><div class="pub" role="region" aria-label="Publication"><div class="wrap"><span>'+(admin.demo?'Mode démo · '+n+' modif. (non enregistrée'+(n>1?'s':'')+')':n+' modification'+(n>1?'s':'')+' en brouillon')+'</span><div class="row"><button class="btn ghost" id="c-discard" type="button">Annuler tout</button>'+(admin.demo?'<button class="btn" type="button" disabled>Démo — non enregistré</button>':'<button class="btn" id="c-pub" type="button"'+(admin.busy?' disabled':'')+'>'+(admin.busy?'Publication…':'Publier pour l\'équipe')+'</button>')+'</div></div></div>';
}
function renderCamp(){
 var h=previewBanner()+header("Campagne de contrôle","",false,"TST")+'<main class="wrap">';
 if(admin.msg)h+='<div class="notice" style="margin-top:14px">'+esc(admin.msg)+'</div>';
 if(admin.ok)h+='<div class="notice ok" style="margin-top:14px">'+esc(admin.ok)+'</div>';
 var cd=campData(),loaded=CAMP_SECS.every(function(sid){return sdata(sid);});
 if(!cd||!loaded){h+='<div class="empty">Chargement…</div></main>';app.innerHTML=h;return;}
 var a=campActive();
 if(!a){
  if(admin.on){
   var cnt={};CAMP_SECS.forEach(function(sid){sdata(sid).items.forEach(function(i){(i.ctrl||[]).forEach(function(k){cnt[k]=(cnt[k]||0)+1;});});});
   var sel=document.getElementById("c-type"),tv=sel?sel.value:"labo",yv=(document.getElementById("c-annee")||{}).value||new Date().getFullYear();
   h+='<section class="adminbar"><h3>Lancer une campagne</h3><p>Choisissez le type de contrôle : la liste de chargement reprend automatiquement tout le matériel de Matériel TST et de Levage qui a ce type de contrôle.</p><div class="fgrid">';
   h+='<div class="field"><label for="c-annee">Année</label><input id="c-annee" type="number" inputmode="numeric" value="'+esc(yv)+'"></div>';
   h+='<div class="field"><label for="c-type">Type de contrôle</label><select id="c-type">'+CTYPES.filter(function(o){return cnt[o[0]];}).map(function(o){return '<option value="'+o[0]+'"'+(tv===o[0]?' selected':'')+'>'+esc(o[1])+' ('+cnt[o[0]]+' matériels)</option>';}).join("")+'</select></div></div>';
   h+='<div class="row"><button class="btn primary" id="c-start" type="button">Lancer la campagne</button></div></section>';
  } else h+='<div class="empty"><p><b>Aucune campagne de contrôle en cours.</b></p><p>Les campagnes sont lancées par l\'administrateur.</p></div>';
  var hist=cd.config.historique||[];
  if(hist.length)h+='<h2 class="h2">Campagnes passées</h2><ul class="hist-list">'+hist.map(function(x){return '<li><b>'+esc(ctLabel(x.type))+' '+x.annee+'</b> · '+esc(frDate(x.debut))+' → '+esc(frDate(x.fin))+' · '+x.total+' matériels'+(x.bilan&&x.bilan.reparation?' · '+x.bilan.reparation+' encore en réparation':'')+'</li>';}).join("")+'</ul>';
  h+='</main>'+footer()+pubBar();app.innerHTML=h;return;
 }
 var its=campItems(a),c=campCounts(its);
 if(!ui.ct)ui.ct=c[""]?"charger":c.camion?"resultats":c.reparation?"reparations":"tout";
 h+='<div class="camp-head"><b>'+esc(ctLabel(a.type))+' '+a.annee+'</b> · lancée le '+esc(frDate(a.debut))+' · '+its.length+' matériels</div>';
 var tabs=[["charger","1. Chargement",c[""],"À charger"],["resultats","2. Résultats",c.camion,"Dans le camion"],["reparations","3. Réparations",c.reparation,"En réparation"],["tout","Tout",its.length,"Total"]];
 h+='<div class="ctabs" role="tablist">'+tabs.map(function(t){return '<button type="button" role="tab" class="ctab'+(ui.ct===t[0]?' on':'')+'" data-ctab="'+t[0]+'" aria-selected="'+(ui.ct===t[0])+'"><span>'+t[1]+'</span><b>'+t[2]+'</b><small>'+t[3]+'</small></button>';}).join("")+'</div>';
 var done=c.atelier+c.repare,pc=its.length?Math.round((its.length-c[""])*100/its.length):0;
 h+='<div class="progress"><span style="width:'+pc+'%"></span></div><div class="ptext"><b>'+(its.length-c[""])+'</b> / '+its.length+' chargés · '+done+' revenus à l\'atelier · '+c.reforme+' réformés</div>';
 h+='<div class="filters"><div class="search">'+I.search+'<input id="q" class="digits" type="search" autocorrect="off" spellcheck="false" placeholder="Chercher : nom, ICB, FT…" value="'+esc(ui.q)+'" autocomplete="off" aria-label="Rechercher"></div></div>';
 var q=norm(ui.q).split(/\s+/).filter(Boolean);
 var list=its.filter(function(x){
  if(ui.ct==="charger"&&!(x.e===""||(x.e==="camion"&&!(x.i.suivi&&x.i.suivi.r))))return false;
  if(ui.ct==="resultats"&&!(x.e==="camion"||((x.e==="atelier"||x.e==="reforme"||x.e==="reparation")&&x.i.suivi&&x.i.suivi.dr===today())))return false;
  if(ui.ct==="reparations"&&!(x.e==="reparation"||x.e==="repare"))return false;
  if(!q.length)return true;
  var hh=norm([x.i.description,x.i.carac,x.i.icb,x.i.ft,x.i.cesar,x.i.serie].join(" ")),hc=hh.replace(/[^a-z0-9]/g,"");
  return q.every(function(t){var tc=t.replace(/[^a-z0-9]/g,"");return hh.indexOf(t)>-1||(tc&&hc.indexOf(tc)>-1);});
 });
 var help={charger:"Cochez chaque matériel au moment où il monte dans le camion.",resultats:"Au retour du contrôle, choisissez le résultat de chaque matériel. Conforme : retour à l'atelier. À réparer ou SERECT : passe en réparation. Réformé : sort de la dotation.",reparations:"Indiquez où le matériel est parti et la date de retour prévue. Touchez « Revenu à l'atelier » à son retour.",tout:"Vue d'ensemble de la campagne."}[ui.ct];
 h+='<p class="help">'+esc(help)+(admin.on?'':' (lecture seule : mode admin nécessaire pour pointer)')+'</p>';
 if(!list.length)h+='<div class="empty">Rien à afficher dans cet onglet.</div>';
 h+='<ul class="items camp">';
 list.forEach(function(x){
  var i=x.i,su=i.suivi&&i.suivi.c===campKey(a)?i.suivi:{},et=ETAPES[x.e]||ETAPES[""],sec=secById(x.sid);
  var meta=[esc(sec.nom)];if(i.ft)meta.push(esc(i.ft));if(i.icb)meta.push('ICB <span class="mono">'+esc(i.icb)+'</span>');if(i.carac)meta.push(esc(i.carac));
  h+='<li class="item'+(ui.ct==="charger"&&admin.on?' inv':'')+'">';
  if(ui.ct==="charger"&&admin.on){var on=x.e!=="";h+='<button type="button" class="chk" data-load="'+esc(i.id)+'" data-sid="'+x.sid+'" aria-pressed="'+on+'" aria-label="'+(on?'Chargé':'Marquer comme chargé')+'"'+(su.r?' disabled':'')+'></button>';}
  h+='<div class="it-main"><div class="it-title"><span>'+esc(i.description||"—")+'</span></div><div class="it-meta">'+meta.map(function(m){return '<span>'+m+'</span>';}).join("")+'</div>';
  if(su.dc)h+='<div class="it-meta"><span>Chargé le '+esc(frDate(su.dc))+'</span>'+(su.r?'<span>Résultat : '+esc(su.r)+'</span>':'')+(su.dret?'<span>Revenu le '+esc(frDate(su.dret))+'</span>':'')+'</div>';
  if(admin.on&&ui.ct==="resultats"){var ro=RESULTS.map(function(r){return r[0];});h+='<div class="row camp-ctl"><select data-resu="'+esc(i.id)+'" data-sid="'+x.sid+'" aria-label="Résultat du contrôle"><option value="">Résultat…</option>'+ro.map(function(o){return '<option value="'+esc(o)+'"'+(su.r===o?' selected':'')+'>'+esc(o)+'</option>';}).join("")+'</select></div>';}
  if(admin.on&&ui.ct==="reparations"&&x.e==="reparation")h+='<div class="row camp-ctl"><input data-dest="'+esc(i.id)+'" data-sid="'+x.sid+'" value="'+esc(su.dest||"")+'" placeholder="Envoyé à (SERECT, fabricant…)" aria-label="Envoyé à"><input type="date" data-ret="'+esc(i.id)+'" data-sid="'+x.sid+'" value="'+esc(su.ret||"")+'" aria-label="Retour prévu"><button type="button" class="btn primary" data-back="'+esc(i.id)+'" data-sid="'+x.sid+'">Revenu à l\'atelier</button></div>';
  else if(su.dest||su.ret)h+='<div class="it-meta">'+(su.dest?'<span>Envoyé à '+esc(su.dest)+'</span>':'')+(su.ret?'<span>Retour prévu '+esc(frDate(su.ret))+'</span>':'')+'</div>';
  h+='</div><div class="it-side"><span class="pill p-'+et[1]+'">'+esc(et[0])+'</span></div></li>';
 });
 h+='</ul>';
 h+='<div class="row" style="margin-top:16px"><button class="btn" id="c-pdf" type="button">'+I.pdf+'PDF de la campagne</button>';
 if(admin.on)h+='<button class="btn danger'+(admin.arm==="close"?' armed':'')+'" id="c-close" type="button">'+(admin.arm==="close"?'Confirmer la clôture':'Clôturer la campagne')+'</button>';
 h+='</div>';
 if(admin.arm==="close")h+='<div class="notice" style="margin-top:10px">La campagne passera dans l\'historique. Les résultats saisis restent dans les fiches du matériel.'+(c.camion||c.reparation?' Attention : '+(c.camion?c.camion+' matériel(s) encore dans le camion. ':'')+(c.reparation?c.reparation+' en réparation.':''):'')+'</div>';
 h+='</main>'+footer()+pubBar();
 if(sheet)h+=renderSheet();
 app.innerHTML=h;
}
function campPdf(){
 var a=campActive();if(!a)return;var its=campItems(a),c=campCounts(its);
 sheet={mode:"pdf-camp",busy:true};render();
 loadPdf().then(function(){
  var J=window.jspdf.jsPDF,doc=new J({orientation:"landscape",unit:"mm",format:"a4"}),W=doc.internal.pageSize.getWidth();
  doc.setFillColor(242,194,48);doc.rect(0,0,W,4,"F");
  doc.setFont("helvetica","bold");doc.setFontSize(18);doc.setTextColor(20,32,43);
  doc.text(pdfSafe("Campagne de contrôle – "+ctLabel(a.type)+" "+a.annee),10,16);
  doc.setFont("helvetica","normal");doc.setFontSize(9.5);doc.setTextColor(86,99,112);
  doc.text(pdfSafe("Édité le "+frToday()+"  ·  lancée le "+frDate(a.debut)+"  ·  "+its.length+" matériels  ·  À charger : "+c[""]+"  ·  Dans le camion : "+c.camion+"  ·  En réparation : "+c.reparation+"  ·  Revenus à l'atelier : "+(c.atelier+c.repare)+"  ·  Réformés : "+c.reforme),10,22);
  var body=its.map(function(x){var su=x.i.suivi&&x.i.suivi.c===campKey(a)?x.i.suivi:{};return [secById(x.sid).nom,x.i.description||"",x.i.carac||"",x.i.ft||"",x.i.icb||"",su.dc?frDate(su.dc):"",su.r||"",ETAPES[x.e][0],[su.dest?"Envoyé à "+su.dest:"",su.ret?"retour prévu "+frDate(su.ret):"",su.dret?"revenu le "+frDate(su.dret):""].filter(Boolean).join(", "),""].map(pdfSafe);});
  doc.autoTable({head:[["Partie","Description","Caract.","FT","ICB","Chargé le","Résultat","Étape","Réparation","Visa"]],body:body,startY:27,margin:{left:10,right:10,bottom:14},theme:"grid",
   styles:{font:"helvetica",fontSize:7.6,cellPadding:1.4,lineColor:[211,218,225],lineWidth:0.2,textColor:[20,32,43]},headStyles:{fillColor:[20,32,43],textColor:[255,255,255]},
   columnStyles:{0:{cellWidth:22},1:{cellWidth:72},2:{cellWidth:20},3:{cellWidth:13},4:{cellWidth:26},5:{cellWidth:17},6:{cellWidth:24},7:{cellWidth:28},9:{cellWidth:14}},
   didDrawPage:function(){doc.setFontSize(8);doc.setTextColor(86,99,112);doc.text(pdfSafe("Campagne "+ctLabel(a.type)+" "+a.annee+" · page "+doc.internal.getNumberOfPages()),W-10,doc.internal.pageSize.getHeight()-7,{align:"right"});}});
  doc.save("campagne-"+a.type+"-"+a.annee+"-"+today()+".pdf");sheet=null;render();
 }).catch(function(){sheet=null;admin.msg="Le PDF n'a pas pu être créé. Vérifiez la connexion internet.";render();});
}

/* ---------- mode d'emploi ---------- */
function renderHelp(){
 var G=[
  ["Consulter le matériel",["Scannez le QR code ou ouvrez le lien, puis choisissez une section (Électroportatif, DSTM, GIPFS, TST…).","Tapez dans la barre de recherche un nom, une FT, une référence ou seulement quelques chiffres d'un numéro ICB (par exemple les 4 derniers).","Touchez une ligne pour ouvrir sa fiche complète : historique des contrôles année par année, dates, commentaires.","Les menus déroulants (par type de matériel) s'ouvrent d'un appui. Les filtres en haut permettent de trier par FT, type de contrôle, résultat d'une année, durée de vie…"]],
  ["Passer en mode admin (une seule fois par téléphone)",["Touchez « Admin » en haut de la page.","Collez votre clé GitHub (elle commence par github_pat_) puis « Valider ».","Le bouton devient jaune « Mode admin » : vous pouvez modifier. Retouchez-le pour revenir en simple consultation."]],
  ["Ajouter du matériel",["Allez dans la bonne partie, en mode admin.","Touchez « + Ajouter », remplissez la fiche puis « Enregistrer ».","Pour plusieurs matériels identiques : ouvrez le premier et touchez « Dupliquer », il ne reste qu'à changer l'ICB ou le n° de série.","Touchez « Publier pour l'équipe » en bas de l'écran quand vous avez fini."]],
  ["Modifier ou supprimer",["En mode admin, touchez la ligne : la fiche s'ouvre en modification.","Changez ce qu'il faut puis « Enregistrer ». « Supprimer » demande une confirmation.","Tant que vous n'avez pas touché « Publier pour l'équipe », rien n'est visible par les autres : « Annuler tout » efface le brouillon."]],
  ["Faire un inventaire",["Dans une partie, en mode admin, touchez « Démarrer un inventaire ».","Une case apparaît devant chaque ligne : cochez ce que vous trouvez. « Seulement les non pointés » montre ce qu'il reste.","Vous pouvez fermer la page et reprendre plus tard sur le même téléphone.","Touchez « Terminer l'inventaire » puis confirmez : chaque matériel coché reçoit la date « vu le » du jour. Publiez, puis sortez le PDF si besoin."]],
  ["Campagne de contrôle (camion atelier)",["TST → « Campagne de contrôle », en mode admin : choisissez l'année et le type de contrôle (Labo, APAVE…), puis « Lancer la campagne ». La liste reprend tout le matériel concerné.","Onglet 1 « Chargement » : cochez chaque matériel au moment où il monte dans le camion.","Onglet 2 « Résultats » : au retour, choisissez le résultat. Conforme → retour atelier. À faire réparer / SERECT → passe en réparation. Réformé → sort de la dotation. Le résultat s'inscrit automatiquement dans l'historique de l'année.","Onglet 3 « Réparations » : notez où le matériel est parti et le retour prévu, puis « Revenu à l'atelier » à son retour.","Publiez régulièrement. En fin de campagne : « PDF de la campagne » puis « Clôturer la campagne »."]],
  ["Retours labo saisis à la main",["Si besoin, en mode admin dans Matériel TST : « Nouvelle campagne 2027 » ajoute la colonne de l'année.","Touchez une ligne et choisissez le résultat dans la case de l'année."]],
  ["Cordes : durée de vie",["Une corde en service est à remplacer 2 ans après sa mise en service ; en stock, 5 ans après sa fabrication.","La date de fin de vie s'affiche sur chaque corde (rouge = périmée, orange = moins de 6 mois). Le filtre « Durée de vie » les liste, et elles passent automatiquement « À commander ».","Pensez à remplir la date de mise en service quand une corde sort du stock, et à passer son état « En service »."]],
  ["Commandes et PDF",["Cochez « À commander » dans la fiche d'un matériel (avec une note). Les manquants du camion, les ruptures de consommables et les cordes en fin de vie y passent tout seuls.","Bouton « PDF » : liste complète, seulement ce qui est filtré à l'écran, ou liste à commander avec les références."]],
  ["QR codes",["Le bouton « QR code » donne le code de la page affichée : accueil, TST, ou une partie précise. Imprimez-le et collez-le à l'endroit du matériel."]]
 ];
 var h=previewBanner()+header("Mode d'emploi","",false,"Retour")+'<main class="wrap guide">';
 G.forEach(function(g,n){h+='<details'+(n===0?' open':'')+'><summary>'+esc(g[0])+'</summary><ol>'+g[1].map(function(x){return '<li>'+esc(x)+'</li>';}).join("")+'</ol></details>';});
 h+='</main>'+footer();app.innerHTML=h;
}

/* ---------- navigation ---------- */
function show(target){
 stopCamera();sheet=null;ui=freshUi();admin.msg="";admin.ok="";admin.arm="";
 if(target&&secById(target)){loadCtx(target);view=target;openG={};saveOpen();}
 else if(target&&(grpById(target)||viewById(target))){saveCtx();curSid=null;T=null;view=target;}
 else{saveCtx();view="home";}
 render();window.scrollTo(0,0);
}
var lastView="home";
function route(){var h=(location.hash||"").replace(/^#/,"");if(h!=="aide")lastView=h||"home";show((secById(h)&&!secById(h).hidden)||grpById(h)||viewById(h)?h:null);}
function goTo(sid){
 if(sid){if(location.hash==="#"+sid)route();else location.hash=sid;}
 else{try{history.pushState(null,"",location.pathname+location.search);}catch(e){}show(null);}
}
window.addEventListener("hashchange",route);
window.addEventListener("popstate",route);

/* ---------- événements ---------- */
app.addEventListener("click",function(e){
 var t=e.target.closest("button,a,.item,#sheet-bg");if(!t)return;
 if(t.classList.contains("it-link"))return;
 if(t.id==="sheet-bg"){if(e.target===t&&!(sheet&&sheet.busy)){sheet=null;render();}return;}
 if(t.dataset&&t.dataset.sec){goTo(t.dataset.sec);return;}
 if(t.id==="b-home"){if(view==="aide"){goTo(lastView==="home"?null:lastView);return;}var cs=secById(view)||grpById(view)||viewById(view);goTo(cs&&cs.parent?cs.parent:null);return;}
 if(t.id==="b-help"){goTo("aide");return;}
 if(t.dataset&&t.dataset.pre!=null){var ic=document.getElementById("f-icb");if(ic){var rest=ic.value.replace(/^.*-/,"").replace(/\D/g,"");ic.value=t.dataset.pre+rest;ic.focus();try{ic.setSelectionRange(ic.value.length,ic.value.length);}catch(er){}}return;}
 if(t.dataset&&t.dataset.load){campLoad(t.dataset.sid,t.dataset.load);return;}
 if(t.dataset&&t.dataset.back){campEdit(t.dataset.sid,t.dataset.back,function(i){i.suivi.e="repare";i.suivi.dret=today();});render();return;}
 if(t.dataset&&t.dataset.ctab){ui.ct=t.dataset.ctab;render();return;}
 if(t.id==="c-start"){campStart();return;}
 if(t.id==="c-close"){if(admin.arm!=="close"){admin.arm="close";render();return;}campClose();return;}
 if(t.id==="c-pub"){publishAll();return;}
 if(t.id==="c-discard"){SECTIONS.forEach(function(sc){var st=store[sc.id];st.draft=null;lsSet(keysFor(sc.id).d,null);});render();return;}
 if(t.id==="c-pdf"){campPdf();return;}
 if(t.dataset&&t.dataset.g!=null){if(filtering())return;var gname=t.dataset.g;if(openG[gname])delete openG[gname];else openG[gname]=1;saveOpen();render();var gb=document.querySelector('.ghead[data-g="'+CSS.escape(gname)+'"]');if(gb)gb.focus();return;}
 if(t.id==="open-all"){e.preventDefault();cur().items.forEach(function(i){openG[groupOf(i)]=1;});saveOpen();render();return;}
 if(t.id==="close-all"){e.preventDefault();openG={};saveOpen();render();return;}
 if(t.id==="reset"){e.preventDefault();ui=freshUi();render();return;}
 if(t.id==="b-retry"){loadAll();return;}
 if(t.id==="b-qr"){sheet={mode:"qr"};render();return;}
 if(t.id==="b-pdf"){sheet={mode:"pdf"};render();return;}
 if(t.id==="p-inv"){exportPdf("inv");return;}
 if(t.id==="p-flt"){exportPdf("flt");return;}
 if(t.id==="p-cmd"){exportPdf("cmd");return;}
 if(t.id==="b-admin"){
  if(admin.on){admin.on=false;admin.demo=false;admin.ok="";render();return;}
  if(admin.token){admin.on=true;render();return;}
  sheet={mode:"login"};render();focusId("l-token");return;
 }
 if(t.id==="b-logout"){lsSet(TKEY,null);admin.token="";admin.on=false;admin.demo=false;admin.scope=null;admin.name="";render();return;}
 if(t.id==="b-add"){sheet={mode:"add"};render();focusId("f-"+T.fields[0].k);return;}
 if(t.id==="b-controle"){sheet={mode:"controle",id:sheet.id,sid:curSid,ans:{}};render();return;}
 if(t.id==="b-releve"){sheet={mode:"releve",id:sheet.id};render();focusId("rv-val");return;}
 if(t.id==="b-ctok"){
  if(!admin.on){if(admin.token){admin.on=true;}else{sheet={mode:"login"};render();focusId("l-token");return;}}
  var vsid=curSid,vid=sheet.id,vs=secItem(vsid,vid)||{};
  var leger=/l.ger/i.test(vs.categorie||"");var mois=leger?24:12;
  var base=vehDate(vs.ct);var nd=base&&base-new Date()>0?base:new Date();nd=addM(nd,mois);
  var nds=String(nd.getDate()).padStart(2,"0")+"/"+String(nd.getMonth()+1).padStart(2,"0")+"/"+nd.getFullYear();
  editItemIn(vsid,vid,function(i){i.ct=nds;i.history=(i.history||[]).concat([{date:frMonth(),obs:"Contrôle technique réalisé — prochain CT le "+nds,verif:lsGet(VKEY)||"",statut:""}]);});
  sheet={mode:"edit",id:vid,done:"ct",doneMsg:"CT repoussé au "+nds};render();return;
 }
 if(t.id==="b-entok"){
  if(!admin.on){if(admin.token){admin.on=true;}else{sheet={mode:"login"};render();focusId("l-token");return;}}
  var esid=curSid,eid=sheet.id,es=secItem(esid,eid)||{},eun=es.unite==="h"?"h":"km";
  var cpt=Number(es.compteur),itv=Number(es.intervalle);
  var emsg="Entretien enregistré";
  if(!isNaN(cpt)&&!isNaN(itv)&&es.compteur!==""&&es.intervalle!==""){
   var ntarget=cpt+itv;emsg="Prochain entretien à "+ntarget+" "+eun;
   editItemIn(esid,eid,function(i){i.entretien_km=ntarget;i.history=(i.history||[]).concat([{date:frMonth(),obs:"Entretien réalisé à "+cpt+" "+eun+" — prochain à "+ntarget+" "+eun,verif:lsGet(VKEY)||"",statut:""}]);});
  } else {
   editItemIn(esid,eid,function(i){i.history=(i.history||[]).concat([{date:frMonth(),obs:"Entretien / révision réalisé"+(es.compteur!==""?" à "+es.compteur+" "+eun:""),verif:lsGet(VKEY)||"",statut:""}]);});
  }
  sheet={mode:"edit",id:eid,done:"ent",doneMsg:emsg};render();return;
 }
 if(t.id==="b-verif"){
  if(!admin.on){if(admin.token){admin.on=true;}else{sheet={mode:"login"};render();focusId("l-token");return;}}
  var vfid=sheet.id;editItemIn(curSid,vfid,function(i){i.date_ctrl=frToday();if(i.etat!=="En service")i.etat="En service";});
  sheet={mode:"edit",id:vfid,done:"verif",doneMsg:"Vérifié le "+frToday()};render();return;
 }
 if(t.id==="b-ics"){
  var icsIt=secItem(curSid,sheet.id)||{},ics=vehICS(icsIt);if(!ics)return;
  try{var blob=new Blob([ics],{type:"text/calendar"}),url=URL.createObjectURL(blob),a=document.createElement("a");
   a.href=url;a.download="rappel-CT-"+String(icsIt.immat||icsIt.nom||"vehicule").replace(/\s+/g,"-")+".ics";
   document.body.appendChild(a);a.click();setTimeout(function(){URL.revokeObjectURL(url);a.remove();},1500);}catch(e){}
  return;
 }
 if(t.id==="b-signal"){
  var sIt=secItem(curSid,sheet.id)||{};
  var txt=prompt("Défaut constaté sur « "+(sIt.nom||"")+(sIt.immat?" "+sIt.immat:"")+" » :",admin.on?(sIt.defaut||""):"");
  if(txt==null)return;txt=txt.trim();if(!txt)return;
  var msg="Défaut véhicule — "+(sIt.nom||"")+(sIt.immat?" ("+sIt.immat+")":"")+" : "+txt+" — signalé le "+frToday();
  if(admin.on){editItemIn(curSid,sheet.id,function(i){i.defaut=txt;i.history=(i.history||[]).concat([{date:frMonth(),obs:"Défaut signalé : "+txt,verif:lsGet(VKEY)||"",statut:""}]);});}
  if(navigator.share){navigator.share({title:"Défaut véhicule",text:msg}).catch(function(){});}
  else if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(msg).then(function(){alert("Message copié — collez-le dans un SMS, un mail ou une note pour le responsable.");}).catch(function(){prompt("Copiez ce message :",msg);});}
  else prompt("Copiez ce message :",msg);
  render();return;
 }
 if(t.id==="b-ctrl-start"){if(!admin.on){if(admin.token){admin.on=true;}else{sheet={mode:"login"};render();focusId("l-token");return;}}sheet={mode:"identify",q:""};render();focusId("id-icb");return;}
 if(t.id==="b-find-scan"){var fsc=SECTIONS.filter(function(s){return !s.hidden;}).map(function(s){return s.id;});sheet={mode:"identify",q:"",dom:"find",scope:fsc,area:"tout le matériel"};render();focusId("id-icb");return;}
 if(t.id==="b-find-home"||t.id==="b-scan-top"){var allsc=SECTIONS.filter(function(s){return !s.hidden;}).map(function(s){return s.id;});sheet={mode:"identify",q:"",dom:"find",scope:allsc,area:"tout le matériel"};render();focusId("id-icb");return;}
 if(t.id==="id-scan"){if(sheet.cam){stopCamera();sheet.cam=false;sheet.frozen=null;}else{sheet.cam=true;sheet.camerr="";sheet.frozen=null;}render();return;}
 if(t.id==="id-freeze"){var vd=document.getElementById("cam-v");
  if(vd&&vd.videoWidth){var cv=document.createElement("canvas");cv.width=vd.videoWidth;cv.height=vd.videoHeight;var cx=cv.getContext("2d");cx.drawImage(vd,0,0);
   try{sheet.frozen=cv.toDataURL("image/jpeg",0.92);}catch(e){sheet.frozen=null;}
   stopCamera();sheet.camerr="";render();
   try{var img=cx.getImageData(0,0,cv.width,cv.height);loadZX().then(function(zx){return zx.readBarcodes(img,{formats:["DataMatrix","QRCode"],tryHarder:true,maxNumberOfSymbols:1});}).then(function(res){
    if(res&&res.length&&res[0].text&&sheet&&sheet.mode==="identify"&&sheet.frozen){if(sheet.dom==="find"){var me=scanMatch(sheet.scope,res[0].text);if(me){var dd=scanDupes(sheet.scope,me.i);sheet.frozen=null;sheet.cam=false;scanFeedback();if(dd.length>1){sheet.q=idValOf(me.i);}else{sheet.found={sid:me.sid,id:me.i.id};sheet.reformArm=false;sheet.presentMsg="";}render();}else{sheet.q=res[0].text;render();}}else{var mu=matchCode(res[0].text);if(mu){stopCamera();sheet={mode:"controle",id:mu.i.id,sid:mu.sid,ans:{},fromScan:true};render();}else{sheet.q=res[0].text;render();}}}
   }).catch(function(){});}catch(e){}
  }else{sheet.camerr="Impossible de figer l'image (caméra pas encore prête).";render();}
  return;}
 if(t.id==="id-unfreeze"){sheet.frozen=null;sheet.camerr="";render();return;}
 if(t.id==="id-torch"){var tr=CAM.track;if(tr&&tr.applyConstraints){var want=!sheet.torch;tr.applyConstraints({advanced:[{torch:want}]}).then(function(){sheet.torch=want;render();}).catch(function(){sheet.torch=false;sheet.camerr="Lampe non disponible sur cet appareil.";render();});}else{sheet.camerr="Lampe non disponible sur cet appareil.";render();}return;}
 if(t.id==="fc-open"&&sheet.found){openElement(sheet.found.sid,sheet.found.id);return;}
 if(t.id==="fc-conform"&&sheet.found){
  if(!admin.on){if(admin.token){admin.on=true;}else{sheet={mode:"login"};render();focusId("l-token");return;}}
  if(!canEditSec(sheet.found.sid))return;
  var ksid=sheet.found.sid,kid=sheet.found.id,knom=(secItem(ksid,kid)||{}).designation||"";
  editItemIn(ksid,kid,function(i){i.statut="Conforme";i.date_ctrl=frToday();i.history=(i.history||[]).concat([{date:frToday(),verif:lsGet(VKEY)||"",obs:"RAS",statut:"Conforme"}]);});
  scanFeedback();scanNext("✓ « "+knom+" » : Conforme. Au suivant.");return;}
 if(t.id==="fc-new"){sheet.found=null;sheet.reformArm=false;sheet.reformMsg="";sheet.presentMsg="";sheet.q="";render();focusId("id-icb");return;}
 if(t.id==="fc-present"&&sheet.found){
  if(!admin.on){if(admin.token){admin.on=true;}else{sheet={mode:"login"};render();focusId("l-token");return;}}
  if(!canEditSec(sheet.found.sid))return;
  var psid=sheet.found.sid,pid=sheet.found.id,ps=store[psid];
  if(!ps.INV)ps.INV={start:today(),seen:{},onlyTodo:false};
  ps.INV.seen[pid]=1;try{localStorage.setItem(keysFor(psid).i,JSON.stringify(ps.INV));}catch(e){}
  if(curSid===psid)INV=ps.INV;
  scanFeedback();var cnt=Object.keys(ps.INV.seen).length;
  sheet.presentMsg="Pointé présent dans « "+secById(psid).nom+" » ("+cnt+" pointé"+(cnt>1?"s":"")+"). Terminez l'inventaire de cette section pour valider.";
  render();return;}
 if(t.id==="fc-reform"&&sheet.found){
  if(!admin.on){if(admin.token){admin.on=true;}else{sheet={mode:"login"};render();focusId("l-token");return;}}
  if(!canEditSec(sheet.found.sid))return;
  if(!sheet.reformArm){sheet.reformArm=true;render();return;}
  var fsid=sheet.found.sid,fid=sheet.found.id,fnom=(secItem(fsid,fid)||{}).designation||"";
  editItemIn(fsid,fid,function(i){i.statut="Réformé";i.date_ctrl=frToday();i.history=(i.history||[]).concat([{date:frToday(),verif:lsGet(VKEY)||"",obs:"Réformé",statut:"Réformé"}]);});
  scanFeedback();scanNext("⚠️ « "+fnom+" » : Réformé. Au suivant.");return;
 }
 if(t.dataset&&t.dataset.sid&&t.dataset.id&&t.classList.contains("idrow")){if(t.dataset.dom==="find"){stopCamera();sheet.found={sid:t.dataset.sid,id:t.dataset.id};sheet.reformArm=false;sheet.reformMsg="";sheet.presentMsg="";render();return;}stopCamera();sheet={mode:"controle",id:t.dataset.id,sid:t.dataset.sid,ans:{},fromScan:true};render();return;}
 if(sheet&&sheet.mode==="controle"&&t.dataset&&t.dataset.q&&t.dataset.v){syncControl();sheet.ans[t.dataset.q]=t.dataset.v;reRenderKeep();return;}
 if(t.id==="cf-save"){
  var csid0=sheet.sid||curSid;if(!canControl(csid0)){sheet=null;admin.msg="Cette partie n'est pas dans votre périmètre : contrôle non enregistré.";render();return;}
  syncControl();var a=sheet.ans,verif=(a.__verif||"").trim(),date=(a.__date||"").trim()||frToday();
  if(verif)lsSet(VKEY,verif);
  var csid=sheet.sid||curSid;
  var res=controlResult(csid,a),detruit=a.__detruit==="OUI",statut=detruit?((TYPES[(secById(csid)||{}).type]||{}).hsLabel||"Détruit"):res.conforme?"Conforme":"Non conforme";
  var obs=(a.__obs||"").trim();if(!obs)obs=res.conforme?"RAS":(res.probs[0]||"Non conforme");if(a.__repar==="OUI")obs+=" · envoyé en entreprise agréée";
  var entry={date:date,verif:verif,obs:obs,statut:statut,reponses:cleanAns(a)};
  var nom=(secItem(csid,sheet.id)||{}).designation||"";
  editItemIn(csid,sheet.id,function(i){i.history=(i.history||[]).concat([entry]);i.statut=statut;i.date_ctrl=date;});
  if(sheet.fromScan){sheet={mode:"identify",q:"",saved:nom};}else{sheet=null;admin.ok=admin.demo?"Mode démo : contrôle de « "+nom+" » simulé, rien n'est enregistré.":"Contrôle de « "+nom+" » enregistré. Touchez « Publier pour l\'équipe » quand vous avez fini.";}
  render();return;
 }
 if(t.id==="b-cfg"){sheet={mode:"cfg"};render();return;}
 if(t.id==="b-year"){
  if(admin.arm!=="year"){admin.arm="year";render();return;}
  ensureDraft();var ys=(admin.draft.config.years||[]).slice();ys.push((ys.length?Math.max.apply(null,ys):new Date().getFullYear()-1)+1);admin.draft.config.years=ys;touch();saveDraft();admin.arm="";ui.ry="";admin.ok="Campagne "+ys[ys.length-1]+" ajoutée. Touchez une ligne pour saisir son résultat.";render();return;
 }
 if(t.id==="s-close"){stopCamera();sheet=null;render();return;}
 if(t.dataset&&t.dataset.st){ui.st=(ui.st===t.dataset.st?"all":t.dataset.st);render();return;}
 if(t.id==="c-save"){ensureDraft();admin.draft.config.inventaire=document.getElementById("c-inv").value.trim();
  if(document.getElementById("c-ref")){var cf=admin.draft.config;cf.ref=document.getElementById("c-ref").value.trim();cf.taille=document.getElementById("c-taille").value.trim();cf.poids=document.getElementById("c-poids").value.trim();cf.equipement=document.getElementById("c-eq").value.split("\n").map(function(x){return x.trim();}).filter(Boolean);}touch();saveDraft();sheet=null;render();return;}
 if(t.id==="s-dup"){var seed=readForm();["serie","icb","cesar"].forEach(function(k){if(k in seed)seed[k]="";});sheet={mode:"add",seed:seed};render();focusId("f-"+T.fields[0].k);return;}
 if(t.id==="s-del"){
  if(!sheet.armed){sheet.armed=true;render();return;}
  ensureDraft();admin.draft.items=admin.draft.items.filter(function(i){return i.id!==sheet.id;});touch();saveDraft();sheet=null;render();return;
 }
 if(t.dataset&&t.dataset.chk){var cid=t.dataset.chk;if(INV.seen[cid])delete INV.seen[cid];else INV.seen[cid]=1;saveInv();render();var cb=document.querySelector('.chk[data-chk="'+CSS.escape(cid)+'"]');if(cb)cb.focus();return;}
 if(t.id==="b-inv-start"){INV={start:today(),seen:{},onlyTodo:false};saveInv();admin.ok="";admin.msg="";admin.arm="";render();return;}
 if(t.id==="b-inv-todo"){INV.onlyTodo=!INV.onlyTodo;saveInv();render();return;}
 if(t.id==="b-inv-end"){if(admin.arm!=="end"){admin.arm="end";render();return;}endInventory();render();return;}
 if(t.id==="b-inv-cancel"){if(admin.arm!=="cancel"){admin.arm="cancel";render();return;}INV=null;saveInv();admin.arm="";render();return;}
 if(t.id==="b-discard"){admin.draft=null;lsSet(DKEY,null);admin.msg="";render();return;}
 if(t.id==="b-pub"){if(pendingSecs().length>1)publishAll();else publish();return;}
 if(t.classList.contains("item")&&t.dataset.id&&T){sheet={mode:admin.on?"edit":"view",id:t.dataset.id};render();return;}
});
app.addEventListener("keydown",function(e){
 if(e.key==="Escape"&&sheet&&!sheet.busy){sheet=null;render();return;}
 var t=e.target;if((e.key==="Enter"||e.key===" ")&&t.classList&&t.classList.contains("item")&&t.dataset.id&&T){e.preventDefault();sheet={mode:admin.on?"edit":"view",id:t.dataset.id};render();}
});
app.addEventListener("input",function(e){
 if(e.target.id==="f-designation"&&T===TYPES.epi){var nf=document.getElementById("f-norme"),nn=epiNorme(e.target.value);if(nf&&nn&&!nf.value.trim())nf.value=nn;return;}
 if(e.target.id==="q"){ui.q=e.target.value;render();return;}
 if(e.target.id==="id-icb"){sheet.q=e.target.value;sheet.okMsg="";if(sheet.cam&&!sheet.frozen&&e.target.value.trim()){stopCamera();sheet.cam=false;sheet.camerr="";}render();return;}
});
app.addEventListener("change",function(e){
 var t=e.target;
 if(t.dataset&&t.dataset.act){syncControl();sheet.ans[t.dataset.act]=t.checked?"OUI":"";reRenderKeep();return;}
 if(t.dataset&&t.dataset.opt){syncControl();sheet.ans[t.dataset.opt]=t.checked?"OUI":"";reRenderKeep();return;}
 if(t.classList.contains("fsel")){ui.f[t.dataset.f]=t.value;render();return;}
 if(t.id==="f-ry"){ui.ry=t.value;ui.rv="";render();return;}
 if(t.id==="f-rv"){ui.rv=t.value;render();return;}
 if(t.id==="f-lf"){ui.lf=t.value;render();return;}
 if(t.dataset&&t.dataset.dest!=null){campEdit(t.dataset.sid,t.dataset.dest,function(i){i.suivi.dest=t.value.trim();});render();return;}
 if(t.dataset&&t.dataset.ret!=null){campEdit(t.dataset.sid,t.dataset.ret,function(i){i.suivi.ret=t.value;});render();return;}
 if(t.dataset&&t.dataset.resu!=null){campResult(t.dataset.sid,t.dataset.resu,t.value);render();return;}
});
app.addEventListener("submit",function(e){
 e.preventDefault();
 if(e.target.id==="f-login"){var tk=document.getElementById("l-token").value.trim();if(tk)login(tk);return;}
 if(e.target.id==="f-releve"){
  if(!admin.on){if(admin.token){admin.on=true;}else{sheet={mode:"login"};render();focusId("l-token");return;}}
  var rv=document.getElementById("rv-val").value.trim();if(rv===""){return;}
  var rsid=curSid,rid=sheet.id,rsec=secItem(rsid,rid)||{},un=rsec.unite==="h"?"h":"km";
  editItemIn(rsid,rid,function(i){i.compteur=rv;i.history=(i.history||[]).concat([{date:frMonth(),obs:"Compteur : "+rv+" "+un,verif:lsGet(VKEY)||"",statut:""}]);});
  scanFeedback();sheet={mode:"edit",id:rid};render();return;
 }
 if(e.target.id!=="f-item")return;
 var f=readForm(),k0=T.fields.filter(function(x){return x.req;})[0];
 if(k0&&!f[k0.k]){focusId("f-"+k0.k);return;}
 ensureDraft();
 if(sheet.mode==="add"){f.id=newId();admin.draft.items.push(f);if(INV){INV.seen[f.id]=1;saveInv();}}
 else{
  var mvEl=document.getElementById("f-move"),tgt=mvEl&&mvEl.value;
  var orig=admin.draft.items.filter(function(i){return i.id===sheet.id;})[0]||{};
  f.id=sheet.id;if(orig.vu)f.vu=orig.vu;if(orig.history)f.history=orig.history;
  if(tgt&&tgt!==curSid&&secById(tgt)){
   admin.draft.items=admin.draft.items.filter(function(i){return i.id!==sheet.id;});
   touch();saveDraft();moveItemInto(tgt,f);
   admin.ok="Élément déplacé vers « "+esc(secById(tgt).nom)+" ». Touchez « Publier pour l'équipe » pour enregistrer.";
   sheet=null;render();return;
  }
  admin.draft.items=admin.draft.items.map(function(i){return i.id!==sheet.id?i:f;});
 }
 sortItems(admin.draft.items);touch();saveDraft();
 if(e.submitter&&e.submitter.id==="s-next"){var nx=clone(f);delete nx.id;delete nx.vu;["icb","serie","cesar"].forEach(function(k){if(k in nx)nx[k]="";});if(nx.qte_init===1)nx.qte="";sheet={mode:"add",seed:nx};admin.ok="";render();var fk=document.getElementById("f-icb")||document.getElementById("f-serie")||document.getElementById("f-"+T.fields[0].k);if(fk)fk.focus();return;}
 sheet=null;render();
});

/* ---------- chargement ---------- */
function emptyData(sec){return {config:{titre:sec.nom,inventaire:"",maj:""},items:[]};}
function loadOne(sec){
 var s=store[sec.id];s.err="";
 function fromPages(){
  return fetch(sec.file+"?t="+Date.now(),{cache:"no-store"}).then(function(r){
   if(r.status===404)return emptyData(sec);
   if(!r.ok)throw new Error("HTTP "+r.status);return r.json();
  }).then(function(j){s.DATA=j;s.SHA=null;});
 }
 var p=admin.token?gh("GET",null,BASE+sec.file).then(function(remote){s.DATA=JSON.parse(b64decode(remote.content));s.SHA=remote.sha;},function(e){if(e.status===404){s.DATA=emptyData(sec);s.SHA=null;return;}return fromPages();}):fromPages();
 return p.then(function(){if(admin.token)restoreDraftFor(sec.id);}).catch(function(){s.err="Impossible de charger la liste. Vérifiez la connexion internet.";})
 .then(function(){if(curSid===sec.id){DATA=s.DATA;SHA=s.SHA;admin.draft=s.draft;}render();});
}
function loadAll(){
 SECTIONS.forEach(function(sec){var s=store[sec.id];s.DATA=null;s.draft=null;});
 if(curSid){DATA=null;admin.draft=null;}
 render();
 SECTIONS.forEach(loadOne);
}
/* ---------- barre de chiffres au-dessus du clavier (champs ICB) ---------- */
var dbar=document.createElement("div");dbar.id="digitbar";dbar.hidden=true;dbar.setAttribute("aria-hidden","true");
dbar.innerHTML="1234567890-".split("").map(function(c){return '<button type="button" tabindex="-1" data-k="'+c+'">'+c+'</button>';}).join("");
document.body.appendChild(dbar);
var dTarget=null;
function placeBar(){if(dbar.hidden)return;var vv=window.visualViewport,h=dbar.offsetHeight;var top=vv?vv.offsetTop+vv.height-h:window.innerHeight-h;dbar.style.top=Math.max(0,top)+"px";}
document.addEventListener("focusin",function(e){if(e.target.classList&&e.target.classList.contains("digits")){dTarget=e.target;dbar.hidden=false;document.body.classList.add("dbar-on");placeBar();setTimeout(placeBar,300);setTimeout(placeBar,700);}});
document.addEventListener("focusout",function(e){if(e.target===dTarget)setTimeout(function(){if(document.activeElement!==dTarget){dbar.hidden=true;dTarget=null;document.body.classList.remove("dbar-on");}},120);});
if(window.visualViewport){window.visualViewport.addEventListener("resize",placeBar);window.visualViewport.addEventListener("scroll",placeBar);}
window.addEventListener("scroll",placeBar);
function dPress(e){var b=e.target.closest("button[data-k]");if(!b||!dTarget)return;e.preventDefault();
 var el=dTarget,st=el.selectionStart==null?el.value.length:el.selectionStart,en=el.selectionEnd==null?st:el.selectionEnd;
 el.value=el.value.slice(0,st)+b.dataset.k+el.value.slice(en);try{el.setSelectionRange(st+1,st+1);}catch(er){}
 el.dispatchEvent(new Event("input",{bubbles:true}));}
dbar.addEventListener("pointerdown",function(e){if(e.pointerType==="touch")return;dPress(e);});
dbar.addEventListener("mousedown",function(e){e.preventDefault();});
dbar.addEventListener("touchstart",function(e){e.preventDefault();dPress(e);},{passive:false});

(function restoreKey(){var t=lsGet(TKEY)||"";if(!t){admin.token="";return;}
 var sep=t.indexOf("~"),pass=(sep>=0?t.slice(0,sep):t).trim().toLowerCase(),ght=sep>=0?t.slice(sep+1).trim():"";
 var K=KEYS[pass];
 if(K){admin.name=K.nom;admin.scope=K.scope.slice();admin.token=K.scope.length?ght:"";lsSet(VKEY,K.nom);if(!K.scope.length){admin.demo=true;}}
 else{admin.token=t;admin.scope=null;admin.name="Admin";}
})();
route();
loadAll();
})();
