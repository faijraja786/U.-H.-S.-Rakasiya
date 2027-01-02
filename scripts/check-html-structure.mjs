import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

const voidTags = new Set(["area","base","br","col","embed","hr","img","input","link","meta","param","source","track","wbr"]);
const optionalEnd = new Set(["li","p","dt","dd","rt","rp","optgroup","option","thead","tbody","tfoot","tr","td","th"]);
function files(dir) {
  return readdirSync(dir,{withFileTypes:true}).flatMap(e=>{const p=join(dir,e.name);return e.isDirectory()?files(p):[p];});
}
const htmlFiles=files("public").filter(p=>p.endsWith(".html"));
let checkedTags=0,checkedScripts=0;
for(const file of htmlFiles){
  const html=readFileSync(file,"utf8"), stack=[];
  const token=/<script\\b([^>]*)>([\\s\\S]*?)<\\/script\\s*>|<style\\b[^>]*>[\\s\\S]*?<\\/style\\s*>|<!--[\\s\\S]*?-->|<![^>]*>|<\\/?([a-zA-Z][\\w:-]*)(?:\\s[^<>]*?)?>/gi;
  let match;
  while((match=token.exec(html))){
    if(match[1]!==undefined){
      const attrs=match[1],source=match[2],type=attrs.match(/\\btype\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))/i);
      const kind=(type?.[1]??type?.[2]??type?.[3]??"").toLowerCase();
      if(!/\\bsrc\\s*=/.test(attrs)&&source.trim()&&(!kind||kind==="module"||kind==="text/javascript"||kind==="application/javascript")){
        const mode=kind==="module"?"module":"commonjs";
        const result=spawnSync(process.execPath,["--check","--input-type="+mode],{input:source,encoding:"utf8"});
        if(result.status!==0)throw new Error("Inline "+mode+" syntax error in "+file+":\\n"+(result.stderr||result.stdout));
        checkedScripts++;
      }
      continue;
    }
    const raw=match[0]; if(raw.startsWith("<!--")||raw.startsWith("<!"))continue;
    const name=(match[3]||"").toLowerCase(); if(!name)continue;
    if(raw.startsWith("</")){
      if(optionalEnd.has(name)&&stack.at(-1)!==name)continue;
      const top=stack.pop();
      if(top!==name)throw new Error("Mismatched closing tag </"+name+"> in "+file+"; expected </"+(top||"none")+">");
    }else if(!voidTags.has(name)&&!raw.endsWith("/>")){
      if(optionalEnd.has(name)&&stack.at(-1)===name)stack.pop();
      stack.push(name);
    }
    checkedTags++;
  }
  if(stack.length)throw new Error("Unclosed HTML tags in "+file+": "+stack.join(", "));
}
process.stdout.write("Validated HTML tag structure in "+htmlFiles.length+" files and "+checkedTags+" tags; parsed "+checkedScripts+" inline scripts.\\n");
