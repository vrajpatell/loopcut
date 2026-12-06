export default {
 poweredByHeader:false,
 async headers(){
  return [{source:'/:path*',headers:[
   {key:'X-Content-Type-Options',value:'nosniff'},
   {key:'Referrer-Policy',value:'no-referrer'},
   {key:'Permissions-Policy',value:'camera=(), microphone=(), geolocation=()'},
   {key:'Content-Security-Policy',value:"frame-ancestors 'none'; object-src 'none'; base-uri 'self'"}
  ]},{source:'/sw.js',headers:[
   {key:'Cache-Control',value:'no-cache, no-store, must-revalidate'},
   {key:'Content-Type',value:'application/javascript; charset=utf-8'}
  ]}];
 }
};
