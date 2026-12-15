"use strict";
// Public configuration snapshot from RainMeter Projects/Travel Assistant/config, source commit below.
// Rainmeter UI visibility flags intentionally not imported; all 11 countries are covered.
// Flight book table cross-checked against the official wiki; no account/runtime data.
const tornTravelConfig=(()=>{const freeze=x=>{if(x&&typeof x==="object"){Object.values(x).forEach(freeze);Object.freeze(x);}return x;};return freeze({
  "schemaVersion": 1,
  "sourceCommit": "c94eb7482a972c9a05c21ceede12d8496117648b",
  "referenceChecked": "2026-12-14",
  "referenceUrl": "https://wiki.torn.com/wiki/Traveling",
  "countries": [
    {
      "id": "united_kingdom",
      "name": "United Kingdom",
      "city": "London",
      "tripBand": "medium",
      "providerCodes": {
        "prometheus": "uni",
        "yata": "uni",
        "droqsdb": "United Kingdom",
        "weav3r": "United Kingdom",
        "tornIntel": "uni"
      },
      "travelSeconds": {
        "standard": 9060,
        "airstrip": 6360,
        "wlt": 4560,
        "business": 2700
      },
      "travelCosts": {
        "standard": 18000,
        "airstrip": 0,
        "wlt": 0,
        "business": null
      },
      "baseTravelCapacity": {
        "standard": 10,
        "airstrip": 15,
        "wlt": 15,
        "business": 15
      },
      "travelTimeSource": "https://wiki.torn.com/wiki/Travel",
      "travelTimeVerifiedAt": "2026-08-21",
      "travelEconomicsSource": "https://wiki.torn.com/wiki/Travel",
      "travelEconomicsVerifiedAt": "2026-08-21",
      "bookTravelSeconds": {
        "standard": 6780,
        "airstrip": 4800,
        "wlt": 3420,
        "business": 2040
      }
    },
    {
      "id": "japan",
      "name": "Japan",
      "city": "Tokyo",
      "tripBand": "long",
      "providerCodes": {
        "prometheus": "jap",
        "yata": "jap",
        "droqsdb": "Japan",
        "weav3r": "Japan",
        "tornIntel": "jap"
      },
      "travelSeconds": {
        "standard": 12780,
        "airstrip": 8940,
        "wlt": 6420,
        "business": 3840
      },
      "travelCosts": {
        "standard": 32000,
        "airstrip": 0,
        "wlt": 0,
        "business": null
      },
      "baseTravelCapacity": {
        "standard": 10,
        "airstrip": 15,
        "wlt": 15,
        "business": 15
      },
      "travelTimeSource": "https://wiki.torn.com/wiki/Travel",
      "travelTimeVerifiedAt": "2026-08-21",
      "travelEconomicsSource": "https://wiki.torn.com/wiki/Travel",
      "travelEconomicsVerifiedAt": "2026-08-21",
      "bookTravelSeconds": {
        "standard": 9600,
        "airstrip": 6720,
        "wlt": 4800,
        "business": 2880
      }
    },
    {
      "id": "mexico",
      "name": "Mexico",
      "city": "Ciudad Juarez",
      "tripBand": "short",
      "providerCodes": {
        "prometheus": "mex",
        "yata": "mex",
        "tornIntel": "mex"
      },
      "travelSeconds": {
        "standard": 1440,
        "airstrip": 1020,
        "wlt": 720,
        "business": 420
      },
      "travelCosts": {
        "standard": 6500,
        "airstrip": 0,
        "wlt": 0,
        "business": null
      },
      "baseTravelCapacity": {
        "standard": 10,
        "airstrip": 15,
        "wlt": 15,
        "business": 15
      },
      "travelTimeSource": "https://wiki.torn.com/wiki/Travel",
      "travelTimeVerifiedAt": "2026-08-21",
      "travelEconomicsSource": "https://wiki.torn.com/wiki/Travel",
      "travelEconomicsVerifiedAt": "2026-08-21",
      "bookTravelSeconds": {
        "standard": 1080,
        "airstrip": 780,
        "wlt": 540,
        "business": 300
      }
    },
    {
      "id": "cayman_islands",
      "name": "Cayman Islands",
      "city": "George Town",
      "tripBand": "short",
      "providerCodes": {
        "prometheus": "cay",
        "yata": "cay",
        "tornIntel": "cay"
      },
      "travelSeconds": {
        "standard": 1980,
        "airstrip": 1380,
        "wlt": 1020,
        "business": 600
      },
      "travelCosts": {
        "standard": 10000,
        "airstrip": 0,
        "wlt": 0,
        "business": null
      },
      "baseTravelCapacity": {
        "standard": 10,
        "airstrip": 15,
        "wlt": 15,
        "business": 15
      },
      "travelTimeSource": "https://wiki.torn.com/wiki/Travel",
      "travelTimeVerifiedAt": "2026-08-21",
      "travelEconomicsSource": "https://wiki.torn.com/wiki/Travel",
      "travelEconomicsVerifiedAt": "2026-08-21",
      "bookTravelSeconds": {
        "standard": 1500,
        "airstrip": 1020,
        "wlt": 780,
        "business": 480
      }
    },
    {
      "id": "canada",
      "name": "Canada",
      "city": "Toronto",
      "tripBand": "short",
      "providerCodes": {
        "prometheus": "can",
        "yata": "can",
        "tornIntel": "can"
      },
      "travelSeconds": {
        "standard": 2340,
        "airstrip": 1620,
        "wlt": 1140,
        "business": 720
      },
      "travelCosts": {
        "standard": 9000,
        "airstrip": 0,
        "wlt": 0,
        "business": null
      },
      "baseTravelCapacity": {
        "standard": 10,
        "airstrip": 15,
        "wlt": 15,
        "business": 15
      },
      "travelTimeSource": "https://wiki.torn.com/wiki/Travel",
      "travelTimeVerifiedAt": "2026-08-21",
      "travelEconomicsSource": "https://wiki.torn.com/wiki/Travel",
      "travelEconomicsVerifiedAt": "2026-08-21",
      "bookTravelSeconds": {
        "standard": 1740,
        "airstrip": 1200,
        "wlt": 900,
        "business": 540
      }
    },
    {
      "id": "hawaii",
      "name": "Hawaii",
      "city": "Honolulu",
      "tripBand": "medium",
      "providerCodes": {
        "prometheus": "haw",
        "yata": "haw",
        "tornIntel": "haw"
      },
      "travelSeconds": {
        "standard": 7620,
        "airstrip": 5340,
        "wlt": 3780,
        "business": 2280
      },
      "travelCosts": {
        "standard": 11000,
        "airstrip": 0,
        "wlt": 0,
        "business": null
      },
      "baseTravelCapacity": {
        "standard": 10,
        "airstrip": 15,
        "wlt": 15,
        "business": 15
      },
      "travelTimeSource": "https://wiki.torn.com/wiki/Travel",
      "travelTimeVerifiedAt": "2026-08-21",
      "travelEconomicsSource": "https://wiki.torn.com/wiki/Travel",
      "travelEconomicsVerifiedAt": "2026-08-21",
      "bookTravelSeconds": {
        "standard": 5700,
        "airstrip": 4020,
        "wlt": 2880,
        "business": 1740
      }
    },
    {
      "id": "argentina",
      "name": "Argentina",
      "city": "Buenos Aires",
      "tripBand": "medium",
      "providerCodes": {
        "prometheus": "arg",
        "yata": "arg",
        "tornIntel": "arg"
      },
      "travelSeconds": {
        "standard": 9480,
        "airstrip": 6660,
        "wlt": 4740,
        "business": 2820
      },
      "travelCosts": {
        "standard": 21000,
        "airstrip": 0,
        "wlt": 0,
        "business": null
      },
      "baseTravelCapacity": {
        "standard": 10,
        "airstrip": 15,
        "wlt": 15,
        "business": 15
      },
      "travelTimeSource": "https://wiki.torn.com/wiki/Travel",
      "travelTimeVerifiedAt": "2026-08-21",
      "travelEconomicsSource": "https://wiki.torn.com/wiki/Travel",
      "travelEconomicsVerifiedAt": "2026-08-21",
      "bookTravelSeconds": {
        "standard": 7140,
        "airstrip": 4980,
        "wlt": 3540,
        "business": 2100
      }
    },
    {
      "id": "switzerland",
      "name": "Switzerland",
      "city": "Zurich",
      "tripBand": "medium",
      "providerCodes": {
        "prometheus": "swi",
        "yata": "swi",
        "tornIntel": "swi"
      },
      "travelSeconds": {
        "standard": 9960,
        "airstrip": 6960,
        "wlt": 4980,
        "business": 3000
      },
      "travelCosts": {
        "standard": 27000,
        "airstrip": 0,
        "wlt": 0,
        "business": null
      },
      "baseTravelCapacity": {
        "standard": 10,
        "airstrip": 15,
        "wlt": 15,
        "business": 15
      },
      "travelTimeSource": "https://wiki.torn.com/wiki/Travel",
      "travelTimeVerifiedAt": "2026-08-21",
      "travelEconomicsSource": "https://wiki.torn.com/wiki/Travel",
      "travelEconomicsVerifiedAt": "2026-08-21",
      "bookTravelSeconds": {
        "standard": 7500,
        "airstrip": 5820,
        "wlt": 3720,
        "business": 2280
      }
    },
    {
      "id": "china",
      "name": "China",
      "city": "Beijing",
      "tripBand": "long",
      "providerCodes": {
        "prometheus": "chi",
        "yata": "chi",
        "tornIntel": "chi"
      },
      "travelSeconds": {
        "standard": 13740,
        "airstrip": 9600,
        "wlt": 6840,
        "business": 4140
      },
      "travelCosts": {
        "standard": 35000,
        "airstrip": 0,
        "wlt": 0,
        "business": null
      },
      "baseTravelCapacity": {
        "standard": 10,
        "airstrip": 15,
        "wlt": 15,
        "business": 15
      },
      "travelTimeSource": "https://wiki.torn.com/wiki/Travel",
      "travelTimeVerifiedAt": "2026-08-21",
      "travelEconomicsSource": "https://wiki.torn.com/wiki/Travel",
      "travelEconomicsVerifiedAt": "2026-08-21",
      "bookTravelSeconds": {
        "standard": 10320,
        "airstrip": 7200,
        "wlt": 5160,
        "business": 3120
      }
    },
    {
      "id": "united_arab_emirates",
      "name": "United Arab Emirates",
      "city": "Dubai",
      "tripBand": "long",
      "providerCodes": {
        "prometheus": "uae",
        "yata": "uae",
        "tornIntel": "uae"
      },
      "travelSeconds": {
        "standard": 15420,
        "airstrip": 10800,
        "wlt": 7680,
        "business": 4620
      },
      "travelCosts": {
        "standard": 32000,
        "airstrip": 0,
        "wlt": 0,
        "business": null
      },
      "baseTravelCapacity": {
        "standard": 10,
        "airstrip": 15,
        "wlt": 15,
        "business": 15
      },
      "travelTimeSource": "https://wiki.torn.com/wiki/Travel",
      "travelTimeVerifiedAt": "2026-08-21",
      "travelEconomicsSource": "https://wiki.torn.com/wiki/Travel",
      "travelEconomicsVerifiedAt": "2026-08-21",
      "bookTravelSeconds": {
        "standard": 11580,
        "airstrip": 8100,
        "wlt": 5820,
        "business": 3480
      }
    },
    {
      "id": "south_africa",
      "name": "South Africa",
      "city": "Johannesburg",
      "tripBand": "long",
      "providerCodes": {
        "prometheus": "sou",
        "yata": "sou",
        "tornIntel": "sou"
      },
      "travelSeconds": {
        "standard": 16920,
        "airstrip": 11820,
        "wlt": 8460,
        "business": 5100
      },
      "travelCosts": {
        "standard": 40000,
        "airstrip": 0,
        "wlt": 0,
        "business": null
      },
      "baseTravelCapacity": {
        "standard": 10,
        "airstrip": 15,
        "wlt": 15,
        "business": 15
      },
      "travelTimeSource": "https://wiki.torn.com/wiki/Travel",
      "travelTimeVerifiedAt": "2026-08-21",
      "travelEconomicsSource": "https://wiki.torn.com/wiki/Travel",
      "travelEconomicsVerifiedAt": "2026-08-21",
      "bookTravelSeconds": {
        "standard": 12720,
        "airstrip": 8880,
        "wlt": 6360,
        "business": 3840
      }
    }
  ],
  "modes": [
    {
      "id": "standard",
      "label": "Standard",
      "shortLabel": "STD",
      "enabled": true
    },
    {
      "id": "airstrip",
      "label": "Airstrip",
      "shortLabel": "AIR",
      "enabled": true
    },
    {
      "id": "wlt",
      "label": "WLT",
      "shortLabel": "WLT",
      "enabled": true
    },
    {
      "id": "business",
      "label": "Business",
      "shortLabel": "BIZ",
      "enabled": true,
      "settingsOnly": true,
      "requiresFreeBusinessClass": true,
      "disabledReason": "Only available from Settings when free Business Class is established (currently 10-star Lingerie Store). Ticket-funded Business travel remains unresolved and is suppressed."
    }
  ],
  "perks": {
    "schemaVersion": 1,
    "companies": [
      {
        "id": "none",
        "label": "None / Other",
        "tornCompanyTypeId": null,
        "effects": []
      },
      {
        "id": "lingerie_store",
        "label": "Lingerie Store",
        "tornCompanyTypeId": 32,
        "effects": [
          {
            "stars": 3,
            "generalCapacityBonus": 2,
            "label": "+2 travel item capacity"
          },
          {
            "stars": 10,
            "freeBusinessClass": true,
            "label": "Free Business Class travel"
          }
        ]
      },
      {
        "id": "cruise_line",
        "label": "Cruise Line",
        "tornCompanyTypeId": 15,
        "effects": [
          {
            "stars": 3,
            "generalCapacityBonus": 2,
            "label": "+2 travel item capacity"
          },
          {
            "stars": 7,
            "informational": "Destination stock report",
            "label": "Destination stock report"
          },
          {
            "stars": 10,
            "generalCapacityBonus": 3,
            "label": "+3 additional travel item capacity"
          }
        ]
      },
      {
        "id": "flower_shop",
        "label": "Flower Shop",
        "tornCompanyTypeId": 3,
        "effects": [
          {
            "stars": 7,
            "itemCategory": "Flower",
            "itemCapacityBonus": 5,
            "label": "+5 flowers abroad"
          },
          {
            "stars": 10,
            "informational": "Flower stock analysis",
            "label": "Flower stock analysis"
          }
        ]
      },
      {
        "id": "toy_shop",
        "label": "Toy Shop",
        "tornCompanyTypeId": 9,
        "effects": [
          {
            "stars": 7,
            "itemCategory": "Plushie",
            "itemCapacityBonus": 5,
            "label": "+5 plushies abroad"
          },
          {
            "stars": 10,
            "informational": "Plushie stock analysis",
            "label": "Plushie stock analysis"
          }
        ]
      },
      {
        "id": "logistics_management",
        "label": "Logistics Management",
        "tornCompanyTypeId": 40,
        "effects": [
          {
            "stars": 5,
            "informational": "Can return to Torn while hospitalized",
            "label": "Return while hospitalized"
          }
        ]
      },
      {
        "id": "theater",
        "label": "Theater",
        "tornCompanyTypeId": 13,
        "effects": [
          {
            "stars": 10,
            "informational": "Hidden traveling status and destination",
            "label": "Hidden travel status / destination"
          }
        ]
      }
    ],
    "faction": {
      "excursionCapacity": {
        "maxLevel": 10,
        "capacityPerLevel": 1
      },
      "travelCost": {
        "maxLevel": 5,
        "reductionPercentPerLevel": 15,
        "maxReductionPercent": 75
      }
    }
  },
  "providers": [
    {
      "id": "prometheus",
      "endpoint": "https://api.prombot.co.uk/api/travel",
      "minimumPollSeconds": 60,
      "priority": 1,
      "liveVerified": false
    },
    {
      "id": "yata",
      "endpoint": "https://yata.yt/api/v1/travel/export/",
      "minimumPollSeconds": 60,
      "priority": 2,
      "liveVerified": false
    }
  ],
  "marketOverrides": {
    "mexico:21": {
      "active": false,
      "status": "legacy_removed",
      "reason": "Dual 92G Berettas were removed from Mexico in 2016.",
      "sourceUrl": "https://wiki.torn.com/wiki/Dual_92G_Berettas"
    },
    "mexico:232": {
      "active": false,
      "status": "legacy_removed",
      "reason": "SIG 550 is absent from the current Mexico shop list; its item history says it has most likely not been sold there since 2021.",
      "sourceUrl": "https://wiki.torn.com/wiki/SIG_550"
    },
    "mexico:327": {
      "active": false,
      "status": "legacy_removed",
      "reason": "Blank Tokens were removed from Mexico on 2025-10-02; item 327 is now Blank Casino Chips.",
      "sourceUrl": "https://wiki.torn.com/wiki/Blank_Casino_Chips"
    },
    "united_arab_emirates:383": {
      "active": false,
      "status": "legacy_removed",
      "reason": "Platinum PDA became Digital Organizer and was made no longer purchasable in UAE on 2024-12-13.",
      "sourceUrl": "https://wiki.torn.com/wiki/Digital_Organizer"
    },
    "united_arab_emirates:440": {
      "active": false,
      "status": "legacy_removed",
      "reason": "Pillow was removed from the UAE shop on 2025-09-25.",
      "sourceUrl": "https://wiki.torn.com/wiki/Pillow"
    }
  }
});})();
if(typeof module!=="undefined")module.exports=tornTravelConfig;
