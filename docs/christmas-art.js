"use strict";
// Public artwork referenced by https://wiki.torn.com/wiki/Christmas_Town.
// Decorative only; labels and controls remain usable if remote art fails.
const tornChristmasArt=(()=>{
 const base="https://www.torn.com/images/items/christmas_town/";
 const files={bucks:"bucks/bucks-1.png",coupon:"coupon/coupon-3.png",bronze:"keys/keys-91.png",silver:"keys/keys-92.png",gold:"keys/keys-93.png"};
 const ornaments={Snowshoes:45,Skis:46,Snowboard:48,Sleigh:47,Snowmobile:49,Tree:43,Labyrinth:37,Car:30,Gravestone:33,Sawmill:39,House:34,"Ship Wheel":41,Gargoyle:32,Skates:42,Puzzle:38,Fairground:31,Jail:36,Twinkle:44,Industrial:35,Scarecrow:40,Ambulance:56,Seraphim:59,"Candy Cane":60,Angel:55,Teddy:57,Krampus:54,Handgun:1,SMG:2,Shotgun:3,Rifle:4,Grenade:5,Dagger:6,Axe:7,Chainsaw:8,Crowbar:9,Taser:10,Sword:11,Shrooms:12,Cannabis:13,"Ninja Star":14,Brick:15,Rope:16,Wreath:17,Present:18,Snowball:19,Cat:21,Gingerbread:22,Word:24,T:25,O:26,R:27,N:28,Garland:53,Typing:52};
 const gameArt={wreath:"Wreath",ginger:"Gingerbread",hangman:"Word",claws:"Cat",snowball:"Snowball",word:"Word",garland:"Garland",typing:"Typing",santa:"Present",present:"Present",wheel:"bucks"};
 function url(id){return Object.hasOwn(files,id)?base+files[id]:Object.hasOwn(ornaments,id)?base+"ornaments/ornaments-"+ornaments[id]+".png":null;}
 function image(id){const src=url(id);return src?'<img class="ct-art" src="'+src+'" width="44" height="44" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">':"";}
 function activity(id){return image(gameArt[id]);}
 return {url,image,activity,ornaments};
})();
if(typeof module!=="undefined")module.exports=tornChristmasArt;
