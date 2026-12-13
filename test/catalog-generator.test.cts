import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { it } from 'node:test';

it('scoped generation preserves saved descriptors and rejects unknown, duplicate and replacement operations', () => {
 const root=mkdtempSync(join(tmpdir(),'famulor-catalog-'));
 try {
  mkdirSync(join(root,'scripts'));
  mkdirSync(join(root,'nodes/Famulor/v3/generated'),{recursive:true});
  const script=join(root,'scripts/generate-catalog.mjs');
  copyFileSync('scripts/generate-catalog.mjs',script);
  const spec=join(root,'openapi.json');
  writeFileSync(spec,JSON.stringify({paths:{'/original':{get:{operationId:'originalOperation',summary:'Original'}},'/new':{post:{operationId:'newOperation',summary:'New'}}}}));
  const catalog=join(root,'nodes/Famulor/v3/generated/catalog.ts');
  const original={id:'originalOperation',method:'GET',path:'/original',summary:'Saved label',description:'Saved contract',tag:'Workspace',parameters:[]};
  const baseline=`export const catalogSource = {"url":"https://example.test/spec","sha256":"original-spec","count":1};\nexport const operations = [\n  ${JSON.stringify(original)},\n];\n`;
  writeFileSync(catalog,baseline);
  const run=(ids:string,check=false)=>spawnSync(process.execPath,[script,spec,'--add-operations',ids,...(check?['--check']:[])],{encoding:'utf8'});
  for(const ids of ['unknownOperation','newOperation,newOperation','originalOperation']) {
   assert.notEqual(run(ids).status,0,ids);
   assert.equal(readFileSync(catalog,'utf8'),baseline);
  }
  assert.equal(run('newOperation').status,0);
  const generated=readFileSync(catalog,'utf8');
  assert.ok(generated.includes(JSON.stringify(original)));
  assert.ok(generated.includes('"sha256":"original-spec"'));
  assert.ok(generated.includes('"operationIds":["newOperation"]'));
  assert.equal(run('newOperation',true).status,0);
 } finally { rmSync(root,{recursive:true,force:true}); }
});

it('scoped refresh adds optional fields and multipart operations while refusing saved contract changes', () => {
 const root=mkdtempSync(join(tmpdir(),'famulor-refresh-'));
 try {
  mkdirSync(join(root,'scripts'));mkdirSync(join(root,'nodes/Famulor/v3/generated'),{recursive:true});
  const script=join(root,'scripts/generate-catalog.mjs');copyFileSync('scripts/generate-catalog.mjs',script);
  const spec=join(root,'openapi.json');const catalog=join(root,'nodes/Famulor/v3/generated/catalog.ts');
  const saved={id:'sendSms',method:'POST',path:'/sms/send',summary:'Send SMS',description:'Saved',tag:'SMS',parameters:[],body:{required:true,fields:[{name:'from_number_id',required:true,type:'string'}]}};
  const unrelated={id:'oldOperation',method:'GET',path:'/old',summary:'Retain',description:'Saved unrelated',tag:'SMS',parameters:[]};
  writeFileSync(catalog,`export const catalogSource = {"sha256":"old","count":2};\nexport const operations = [\n  ${JSON.stringify(saved)},\n  ${JSON.stringify(unrelated)},\n];\n`);
  const document={paths:{'/sms/send':{post:{operationId:'sendSms',tags:['SMS'],requestBody:{required:true,content:{'application/json':{schema:{type:'object',required:['from_number_id'],properties:{from_number_id:{type:'string'},delivery_mode:{type:'string'}}}}}}}},'/asset':{post:{operationId:'uploadAsset',tags:['SMS'],requestBody:{required:true,content:{'multipart/form-data':{schema:{type:'object',required:['file'],properties:{file:{type:'string',format:'binary'}}}}}}}}}};
  writeFileSync(spec,JSON.stringify(document));
  const run=(check=false)=>spawnSync(process.execPath,[script,spec,'--refresh-operations','sendSms,uploadAsset',...(check?['--check']:[])],{encoding:'utf8'});
  assert.equal(run().status,0);assert.equal(run(true).status,0);
  const generated=readFileSync(catalog,'utf8');assert.ok(generated.includes(JSON.stringify(unrelated)));assert.ok(generated.includes('"multipart":true'));assert.ok(generated.includes('"name":"delivery_mode","required":false'));
  document.paths['/sms/send'].post.requestBody.content['application/json'].schema.required=[];
  writeFileSync(spec,JSON.stringify(document));assert.notEqual(run().status,0);assert.equal(readFileSync(catalog,'utf8'),generated);
 }finally{rmSync(root,{recursive:true,force:true});}
});

it('offers replacement by payment ID on the existing custom-payment action', () => {
 const source=readFileSync(join(process.cwd(),'nodes/Famulor/v3/generated/catalog.ts'),'utf8');
 const line=source.split('\n').find((entry)=>entry.startsWith('  {"id":"createPlatformCustomPayment"'));
 assert.ok(line);
 const operation=JSON.parse(line.trim().replace(/,$/,''));
 const field=operation.body.fields.find((item:{name:string})=>item.name==='replace_payment_id');
 assert.ok(field);
 assert.equal(field.required,false);
 assert.equal(field.format,'uuid');
});

it('refreshes the Twilio switch union and preserves saved existing-trunk fields', () => {
 const root = mkdtempSync(join(tmpdir(), 'famulor-twilio-catalog-'));
 try {
  mkdirSync(join(root, 'scripts'));
  mkdirSync(join(root, 'nodes/Famulor/v3/generated'), { recursive: true });
  const script = join(root, 'scripts/generate-catalog.mjs');
  copyFileSync('scripts/generate-catalog.mjs', script);
  const spec = join(root, 'openapi.json');
  const catalog = join(root, 'nodes/Famulor/v3/generated/catalog.ts');
  const operationId = 'switchTwilioRegion';
  const path = '/carrier-connections/{id}/numbers/{numberId}/region-switch';
  const baseline = {
   id: operationId, method: 'POST', path, summary: 'Switch Twilio region', description: 'Saved', tag: 'Carrier Connections', parameters: [],
   body: { required: true, fields: [
    { name: 'direction', required: true, type: 'string', enum: ['outbound_only', 'bidirectional'] },
    { name: 'trunk_token', required: true, type: 'string' },
   ] },
  };
  writeFileSync(catalog, "export const catalogSource = {\"sha256\":\"old\",\"count\":1};\nexport const operations = [\n  " + JSON.stringify(baseline) + ",\n];\n");
  const managed = {
   required: ['mode', 'direction', 'managed_token'],
   properties: {
    mode: { type: 'string', enum: ['managed'] },
    direction: { type: 'string', enum: ['bidirectional'] },
    managed_token: { type: 'string', minLength: 1, maxLength: 4096 },
   },
  };
  const schema = {
   oneOf: [{
    required: ['direction', 'trunk_token'],
    properties: {
     mode: { type: 'string', enum: ['existing'] },
     direction: { type: 'string', enum: ['outbound_only', 'bidirectional'] },
     trunk_token: { type: 'string' },
    },
   }, managed],
  };
  const document = { paths: { [path]: { post: {
   operationId, tags: ['Carrier Connections'],
   requestBody: { required: true, content: { 'application/json': { schema } } },
  } } } };
  writeFileSync(spec, JSON.stringify(document));
  const run = () => spawnSync(process.execPath, [script, spec, '--refresh-operations', operationId], { encoding: 'utf8' });
  const generation = run();
  assert.equal(generation.status, 0, generation.stderr);
  const generated = readFileSync(catalog, 'utf8');
  assert.match(generated, /"name":"mode","required":false,"type":"string","enum":\["existing","managed"\],"default":"existing"/);
  assert.match(generated, /"name":"managed_token","required":false,"type":"string","minLength":1,"maxLength":4096/);
  assert.match(generated, /"name":"trunk_token","required":true/);
  managed.properties.direction.enum = ['outbound_only'];
  writeFileSync(spec, JSON.stringify(document));
  assert.notEqual(run().status, 0);
  assert.equal(readFileSync(catalog, 'utf8'), generated);
 } finally {
  rmSync(root, { recursive: true, force: true });
 }
});

it('offers a code tool test without changing saved HTTP test inputs', () => {
  const catalog = readFileSync('nodes/Famulor/v3/generated/catalog.ts', 'utf8');
  const descriptor = catalog.split('\n').find(line => line.startsWith('  {"id":"testTool"'));
  assert.ok(descriptor);
  const operation = JSON.parse(descriptor.trim().replace(/,$/, ''));
  const fields = operation.body.fields as Array<{
    name: string;
    type: string;
    required: boolean;
    enum?: string[];
    format?: string;
    default?: string;
  }>;
  assert.deepEqual(fields.filter(field => ['tool_id', 'config', 'values', 'call_values'].includes(field.name))
    .map(({ name, type, required }) => ({ name, type, required })), [
    { name: 'tool_id', type: 'string', required: false },
    { name: 'config', type: 'object', required: true },
    { name: 'values', type: 'object', required: false },
    { name: 'call_values', type: 'object', required: false },
  ]);
  assert.equal(fields.find(field => field.name === 'tool_id')?.format, 'uuid');
  const mode = fields.find(field => field.name === 'type');
  assert.deepEqual(mode?.enum, ['api', 'code']);
  assert.equal(mode?.required, false);
  assert.equal(mode?.default, undefined);
  const variables = fields.find(field => field.name === 'variables');
  assert.equal(variables?.type, 'object');
  assert.equal(variables?.required, false);
});

it('scoped body-field updates preserve saved descriptors and conditional requirements', () => {
 const root=mkdtempSync(join(tmpdir(),'famulor-field-'));
 try {
  mkdirSync(join(root,'scripts'));mkdirSync(join(root,'nodes/Famulor/v3/generated'),{recursive:true});
  const script=join(root,'scripts/generate-catalog.mjs');copyFileSync('scripts/generate-catalog.mjs',script);
  const spec=join(root,'openapi.json');const catalog=join(root,'nodes/Famulor/v3/generated/catalog.ts');
  const original={id:'originalOperation',method:'GET',path:'/original',summary:'Saved label',description:'Saved contract',tag:'Workspace',parameters:[]};
  const stored={id:'newOperation',method:'POST',path:'/new',summary:'New',description:'New',tag:'Workspace',parameters:[],body:{required:true,fields:[{name:'type',type:'string',required:false},{name:'prefix',type:'string',required:true}]}};
  writeFileSync(catalog,`export const catalogSource = {"url":"https://example.test/spec","sha256":"original-spec","count":2};\nexport const operations = [\n  ${JSON.stringify(original)},\n  ${JSON.stringify(stored)},\n];\n`);
  const conditional={type:'object',properties:{type:{type:'string',description:'Unrelated change'},prefix:{type:'string'}},allOf:[{if:{properties:{type:{const:'local'}}},then:{required:['prefix']}}]};
  writeFileSync(spec,JSON.stringify({paths:{'/original':{get:{operationId:'originalOperation',summary:'Unrelated edit'}},'/new':{post:{operationId:'newOperation',summary:'New',requestBody:{content:{'application/json':{schema:conditional}}}}}}}));
  const update=(field:string,check=false)=>spawnSync(process.execPath,[script,spec,'--update-body-field',field,...(check?['--check']:[])],{encoding:'utf8'});
  assert.notEqual(update('newOperation.unknown').status,0);
  assert.equal(update('newOperation.prefix').status,0);
  const updated=readFileSync(catalog,'utf8');
  assert.ok(updated.includes(JSON.stringify(original)));
  assert.ok(updated.includes('"name":"prefix","required":false,"type":"string"'));
  assert.ok(updated.includes('"fieldUpdates":{"newOperation.prefix":'));
  assert.equal(update('newOperation.prefix',true).status,0);
 } finally { rmSync(root,{recursive:true,force:true}); }
});

it('offers the announcement switch and text as optional assistant update fields', () => {
 const source = readFileSync('nodes/Famulor/v3/generated/catalog.ts', 'utf8');
 for (const id of ['replaceAssistant', 'updateAssistant']) {
  const line = source.split('\n').find((entry) => entry.startsWith(`  {"id":"${id}"`));
  assert.ok(line);
  const { body } = JSON.parse(line.trim().replace(/,$/, ''));
  for (const name of ['knowledge_search_announcement_enabled', 'knowledge_search_announcement_text']) {
   assert.equal(body.fields.find((field: { name: string }) => field.name === name)?.required, false);
  }
 }
});
