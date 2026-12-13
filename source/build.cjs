const path=require('node:path'), fs=require('node:fs'), esbuild=require('esbuild')
const result=esbuild.buildSync({
  nodePaths:process.env.NODE_PATH?.split(path.delimiter) || [],
  absWorkingDir:__dirname,entryPoints:['src/main.tsx'],bundle:true,metafile:true,
  outfile:'../dist/script.js',format:'iife',jsx:'automatic',platform:'browser',target:'es2022',
  alias:{'@':path.join(__dirname,'src')},
  define:{'process.env.NODE_ENV':'"production"'},minify:true,legalComments:"inline"
})
const packages=new Set()
for(const key of Object.keys(result.metafile.inputs)){
  const m=key.match(/^(.*node_modules\/(?:@[^/]+\/)?[^/]+)/)
  if(m)packages.add(path.resolve(__dirname,m[1]))
}
let notices=''
for(const folder of [...packages].sort()){
  const info=JSON.parse(fs.readFileSync(path.join(folder,'package.json'),'utf8'))
  const file=fs.readdirSync(folder).find(s=>/^licen[cs]e(\.(txt|md))?$/i.test(s))
  notices+=info.name+' '+info.version+' · '+info.license+'\n'+(file?fs.readFileSync(path.join(folder,file),'utf8'):'')+'\n\n'
}
fs.writeFileSync(path.join(__dirname,'../dist/NOTICES.txt'),notices)
