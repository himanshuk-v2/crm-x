const fallbackCurrencies=["AED","AFN","ALL","AMD","ANG","AOA","ARS","AUD","AWG","AZN","BAM","BBD","BDT","BGN","BHD","BIF","BMD","BND","BOB","BRL","BSD","BTN","BWP","BYN","BZD","CAD","CDF","CHF","CLP","CNY","COP","CRC","CUP","CVE","CZK","DJF","DKK","DOP","DZD","EGP","ERN","ETB","EUR","FJD","FKP","GBP","GEL","GHS","GIP","GMD","GNF","GTQ","GYD","HKD","HNL","HRK","HTG","HUF","IDR","ILS","INR","IQD","IRR","ISK","JMD","JOD","JPY","KES","KGS","KHR","KMF","KPW","KRW","KWD","KYD","KZT","LAK","LBP","LKR","LRD","LSL","LYD","MAD","MDL","MGA","MKD","MMK","MNT","MOP","MRU","MUR","MVR","MWK","MXN","MYR","MZN","NAD","NGN","NIO","NOK","NPR","NZD","OMR","PAB","PEN","PGK","PHP","PKR","PLN","PYG","QAR","RON","RSD","RUB","RWF","SAR","SBD","SCR","SDG","SEK","SGD","SHP","SLE","SOS","SRD","SSP","STN","SVC","SYP","SZL","THB","TJS","TMT","TND","TOP","TRY","TTD","TWD","TZS","UAH","UGX","USD","UYU","UZS","VES","VND","VUV","WST","XAF","XCD","XOF","XPF","YER","ZAR","ZMW","ZWL"];
export type CurrencyOption={code:string;name:string;label:string};
export const currencyOptions:CurrencyOption[]=(()=>{
 const codes=[...new Set([...(typeof Intl!=="undefined"&&(Intl as any).supportedValuesOf?(Intl as any).supportedValuesOf("currency"):[]),...fallbackCurrencies])].sort();
 const names=new Intl.DisplayNames(["en"],{type:"currency"});
 return codes.map(code=>{let name=code;try{name=names.of(code)||code}catch{}return {code,name,label:code+" — "+name}});
})();
export const formatDealCurrency=(value:number,currency?:string)=>{
 const code=currency||"INR";
 try{return new Intl.NumberFormat("en-IN",{style:"currency",currency:code,maximumFractionDigits:0}).format(value||0)}
 catch{return code+" "+new Intl.NumberFormat("en-IN",{maximumFractionDigits:0}).format(value||0)}
};
