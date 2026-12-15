'use strict';
const locale=process.env.RIVER_LANG||Intl.DateTimeFormat().resolvedOptions().locale;
const language=/^zh([_-]|$)/i.test(locale)?'zh':'en';
const t=(zh,en)=>language==='zh'?zh:en;
module.exports={language,t};
