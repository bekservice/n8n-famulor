import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe,it } from 'node:test';
import type { IExecuteFunctions,IHttpRequestOptions,INodeParameters } from 'n8n-workflow';
import { NodeApiError, NodeHelpers } from 'n8n-workflow';
import { Famulor } from '../nodes/Famulor/Famulor.node';
import { FamulorTrigger } from '../nodes/Famulor/FamulorTrigger.node';
import { FamulorV3 } from '../nodes/Famulor/v3/FamulorV3.node';
import { operations,catalogSource } from '../nodes/Famulor/v3/generated/catalog';
import { isLegacyTopLevelField, operationProperties } from '../nodes/Famulor/v3/properties';
import { famulorV3Api,safeBaseUrl } from '../nodes/Famulor/v3/client';
import { resourceFor, resourceOptions, resources } from '../nodes/Famulor/v3/resources';
import type { ILoadOptionsFunctions } from 'n8n-workflow';
import type { ApiField } from '../nodes/Famulor/v3/types';

const node=new FamulorV3();
const uuid='00000000-0000-4000-8000-000000000001';
function sample(field:ApiField):unknown {
 if(field.enum) return field.enum.find(value=>value!==null);
 if(field.type==='boolean')return false;
 if(['integer','number'].includes(field.type))return field.minimum??1;
 if(field.type==='array')return [];
 if(['object','json'].includes(field.type))return {};
 return field.format==='uuid'?uuid:'test'.padEnd(Math.max(field.minLength??1,4),'x').slice(0,field.maxLength);
}
function context(params:Record<string,unknown>,send:(options:IHttpRequestOptions)=>Promise<unknown>,count=1,fail=false):IExecuteFunctions {
 return {getInputData:()=>Array.from({length:count},()=>({json:{}})),getNodeParameter:(name:string,_index:number,fallback:unknown)=>Object.hasOwn(params,name)?params[name]:fallback,getCredentials:async()=>({apiKey:'test-key',baseUrl:'https://app.famulor.io'}),getNode:()=>({name:'Famulor',typeVersion:3}),continueOnFail:()=>fail,helpers:{httpRequestWithAuthentication:async function(_name:string,options:IHttpRequestOptions){return send(options);},prepareBinaryData:async(_body:Buffer,fileName:string,mimeType:string)=>({data:'test',mimeType,fileName})}} as unknown as IExecuteFunctions;
}

// A former requirement may be relaxed if its saved parameter key stays at
// the top level and a new node can omit it without changing the request body.
function assertSavedRequiredness(operation: typeof operations[number], before: ApiField, after: ApiField) {
 const name = `${before.in ?? 'body'}_${before.name}`;
 if (isLegacyTopLevelField(operation, name) && before.required && !after.required) {
  const property = operationProperties(operation).find(option => option.name === name);
  assert.ok(property);
  assert.equal(property.default, '');
  return;
 }
 assert.equal(after.required, before.required, `${operation.id}: ${before.name} requiredness`);
}

describe('native API actions',()=>{
 it('preserves both hours of a clock change in the workspace briefing', async () => {
  const hourly = ['2026-10-25T00:00:00.000Z', '2026-10-25T01:00:00.000Z'].map((start_at, conversations) => (
   { start_at, conversations, bookings: 0, leads: 0, callbacks: 0 }
  ));
  const data = { day: '2026-10-25', timezone: 'Europe/Berlin', hourly, conversations: 1 };
  const result = await node.execute.call(context(
   { resource: 'Dashboards', operation: 'getWorkspaceBriefing' },
   async () => ({ statusCode: 200, body: { data } }),
  ));
  assert.deepEqual(result[0][0].json, data);
 });
 it('previews without a confirmation and forwards only the approved comparison on retry', async () => {
  const calls: IHttpRequestOptions[] = [];
  const send = async (request: IHttpRequestOptions) => {
   calls.push(request);
   return { statusCode: 200, body: { data: {} } };
  };
  await node.execute.call(context({ resource: 'Dashboards', operation: 'getWorkspaceBriefing' }, send));
  const preview = { resource: 'Simulations', operation: 'compareAssistantTest', path_id: uuid, path_testId: uuid, optionalFields: { body_version_id: uuid } };
  await node.execute.call(context(preview, send));
  const approved = { ...preview, optionalFields: { ...preview.optionalFields, body_confirmation_id: 'a'.repeat(64) } };
  await node.execute.call(context(approved, send));
  await node.execute.call(context(approved, send));
  assert.equal(new URL(calls[0].url).pathname, '/api/v1/workspace/briefing');
  assert.equal(new URL(calls[1].url).pathname, '/api/v1/assistants/'+uuid+'/tests/'+uuid+'/compare');
  assert.deepEqual(calls[1].body,{ version_id:uuid });
  assert.deepEqual(calls[2].body,{ version_id:uuid, confirmation_id:'a'.repeat(64) });
  assert.deepEqual(calls[3].body,calls[2].body);
 });
 it('reads a Loop estimate and preserves the same approved request ID, zero generation and scope on retry', async () => {
  const params = { resource: 'Famulor Loop', path_id: uuid, optionalFields: { query_scope: 'workspace' } };
  const requestId = '00000000-0000-4000-8000-000000000002';
  const calls: IHttpRequestOptions[] = [];
  const send = async (request: IHttpRequestOptions) => {
   calls.push(request);
   return { statusCode: request.method === 'GET' ? 200 : 202, body: { data: { generation: request.method === 'GET' ? 0 : 1, status: request.method === 'GET' ? 'idle' : 'processing' } } };
  };
  await node.execute.call(context({ ...params, operation: 'getLoopCallTranscription' }, send));
  const approved = { ...params, operation: 'requestLoopCallTranscription', body_request_id: requestId, body_expected_generation: 0 };
  await node.execute.call(context(approved, send));
  await node.execute.call(context(approved, send));
  assert.deepEqual(calls.map(call => call.method), ['GET', 'POST', 'POST']);
  for (const call of calls) {
   const url = new URL(call.url);
   assert.equal(url.pathname, '/api/v1/loop/calls/' + uuid + '/transcription');
   assert.equal(url.searchParams.get('scope'), 'workspace');
   if (call.method === 'POST') assert.deepEqual(call.body, { request_id: requestId, expected_generation: 0 });
  }
 });
 it('sends Audience field conditions as one JSON value alongside existing filters', async () => {
  const conditions = [
   { field: 'phone', op: 'starts_with', value: '+49' },
   { field: 'name', op: 'not_contains', value: 'Demo, Inc.' },
  ];
  const params = {
   resource: 'Leads', operation: 'listAudienceContacts',
   optionalFields: {
    query_contact_fields: JSON.stringify(conditions),
    query_next_attempt_from: '2026-12-05T00:00:00Z',
    query_search: 'renewal',
   },
  };
  await node.execute.call(context(params, async (request) => {
   assert.equal(request.method, 'GET');
   const url = new URL(request.url);
   assert.equal(url.pathname, '/api/v1/leads');
   assert.deepEqual(JSON.parse(url.searchParams.get('contact_fields')!), conditions);
   assert.equal(url.searchParams.get('next_attempt_from'), '2026-12-05T00:00:00Z');
   assert.equal(url.searchParams.get('search'), 'renewal');
   assert.equal(url.searchParams.get('match'), null);
   return { statusCode: 200, body: { data: [] } };
  }));
 });

 it('passes the configured OR mode with the Audience contact conditions', async () => {
  const conditions = [
   { field: 'name', op: 'contains', value: 'Demo, Inc.' },
   { field: 'phone', op: 'starts_with', value: '+49' },
  ];
  await node.execute.call(context({
   resource: 'Leads', operation: 'listAudienceContacts',
   optionalFields: { query_match: 'any', query_contact_fields: JSON.stringify(conditions) },
  }, async (request) => {
   const url = new URL(request.url);
   assert.equal(url.searchParams.get('match'), 'any');
   assert.deepEqual(JSON.parse(url.searchParams.get('contact_fields')!), conditions);
   return { statusCode: 200, body: { data: [] } };
  }));
 });

 it('requires the observed switch revision when restoring Twilio routing', async () => {
  const operation = operations.find(op => op.id === 'restoreTwilioRegion')!;
  const revision = '00000000-0000-4000-8000-000000000002';
  const params = { resource: operation.tag, operation: operation.id, path_id: uuid, path_numberId: uuid };
  const calls: IHttpRequestOptions[] = [];
  const send = async (req: IHttpRequestOptions) => {
   calls.push(req);
   return {statusCode: 200, body: {data: {status: 'restored', cleanup_pending: true, switch_revision: revision}}};
  };
  await assert.rejects(node.execute.call(context(params, send)), /switch_revision/);
  assert.equal(calls.length, 0);
  await node.execute.call(context({...params, query_switch_revision: revision}, send));
  assert.equal(calls[0].method, 'DELETE');
  assert.equal(new URL(calls[0].url).searchParams.get('switch_revision'), revision);
 });
 it('switches Twilio regions using only the saved target login or the selected encrypted credential', async () => {
  const operation = operations.find(op => op.id === 'switchTwilioRegion')!;
  const properties = JSON.stringify(operationProperties(operation));
  for (const key of ['body_extra', 'body_sip_username', 'body_sip_password']) assert.ok(!properties.includes(key));
  const params = {
   resource: operation.tag, operation: operation.id, path_id: uuid, path_numberId: uuid,
   body_direction: 'outbound_only', body_trunk_token: 'preview-token', body_mode: 'legacy-unrelated-input',
   optionalFields: { body_sip_password: 'untrusted', body_extra: '{"sip_username":"untrusted"}' },
  };
  const saved = NodeHelpers.getNodeParameters(
   node.description.properties, params as INodeParameters, true, false, { typeVersion: 3 }, node.description,
  );
  assert.equal(saved?.twilioRegionSwitchMode, 'existing');
  assert.equal(saved?.body_direction, params.body_direction);
  assert.equal(saved?.body_trunk_token, params.body_trunk_token);
  const body = { direction: 'outbound_only', trunk_token: 'preview-token' };
  for (const useCredentialSipLogin of [false, true]) {
   const calls: IHttpRequestOptions[] = [];
   const ctx = context({ ...params, useCredentialSipLogin }, async req => {
    calls.push(req);
    return {statusCode: 200, body: {data: {switched: true}}};
   });
   ctx.getCredentials = (async () => ({apiKey: 'test', sipUsername: 'fixture-user', sipPassword: 'fixture-secret'})) as typeof ctx.getCredentials;
   const result = await node.execute.call(ctx);
   assert.deepEqual(calls[0].body, useCredentialSipLogin ? {...body, sip_username: 'fixture-user', sip_password: 'fixture-secret'} : body);
   assert.ok(!JSON.stringify(result).includes('fixture-secret'));
  }
  await assert.rejects(node.execute.call(context({...params, useCredentialSipLogin: true}, async () => {
   assert.fail('No network request for missing SIP credentials');
  })), /Configure both SIP login fields/);
 });

 it('uses the managed preview token without reading the saved existing-trunk inputs', async () => {
  const operation = operations.find(op => op.id === 'switchTwilioRegion')!;
  const properties = operationProperties(operation);
  for (const name of ['body_direction', 'body_trunk_token', 'useCredentialSipLogin']) {
   assert.deepEqual(properties.find(property => property.name === name)?.displayOptions?.show?.twilioRegionSwitchMode, ['existing']);
  }
  assert.deepEqual(properties.find(property => property.name === 'body_managed_token')?.displayOptions?.show?.twilioRegionSwitchMode, ['managed']);
  assert.equal(properties.find(property => property.name === 'body_managed_token')?.required, true);

  const common = { resource: operation.tag, path_id: uuid, path_numberId: uuid };
  const calls: IHttpRequestOptions[] = [];
  const send = async (request: IHttpRequestOptions) => {
   calls.push(request);
   return { statusCode: 200, body: { data: { managed_available: true, managed_token: 'managed-preview-token' } } };
  };
  const [preview] = await node.execute.call(context({ ...common, operation: 'previewTwilioRegionSwitch' }, send));
  assert.equal(calls[0].method, 'GET');
  const params = {
   ...common, operation: operation.id, twilioRegionSwitchMode: 'managed', body_managed_token: preview[0].json.managed_token,
   body_direction: 'outbound_only', body_trunk_token: 'previously-saved-token', useCredentialSipLogin: true,
   optionalFields: { body_sip_username: 'untrusted', body_sip_password: 'untrusted', body_extra: '{"extra":true}' },
  };
  const ctx = context(params, send);
  const get = ctx.getNodeParameter;
  ctx.getNodeParameter = ((name: string, index: number, fallback: unknown) => {
   assert.ok(!['body_direction', 'body_trunk_token', 'useCredentialSipLogin', 'optionalFields'].includes(name));
   return get.call(ctx, name, index, fallback);
  }) as typeof ctx.getNodeParameter;
  await node.execute.call(ctx);
  assert.equal(calls[1].method, 'POST');
  assert.deepEqual(calls[1].body, { mode: 'managed', direction: 'bidirectional', managed_token: 'managed-preview-token' });

  await assert.rejects(node.execute.call(context({ ...params, body_managed_token: '' }, async () => {
   assert.fail('No network request for a missing managed token');
  })), /managed_token/);
 });

 it('discovers booking holidays and sends policy-only updates without losing saved inputs', async () => {
  const path = 'https://app.famulor.io/api/v1';
  const calls: IHttpRequestOptions[] = [];
  const send = async (request: IHttpRequestOptions) => {
   calls.push(request);
   return { statusCode: 200, body: { data: { id: uuid } } };
  };
  const policy = { country_code: 'AT', subdivision_code: 'AT-NÖ', overrides: { 'optional:christmas-eve': true } };
  await node.execute.call(context({
   resource: 'Bookings', operation: 'getBookingHolidayCatalog',
   optionalFields: { query_country_code: 'AT', query_subdivision_code: 'AT-NÖ', query_locale: 'de' },
  }, send));
  assert.equal(calls[0].method, 'GET');
  const catalogUrl = new URL(calls[0].url);
  assert.equal(catalogUrl.pathname, '/api/v1/booking-holidays');
  assert.equal(catalogUrl.searchParams.get('subdivision_code'), 'AT-NÖ');
  for (const example of [
   { saved: {}, holiday: JSON.stringify(policy), expected: { public_holidays: policy } },
   { saved: {}, holiday: 'null', expected: { public_holidays: null } },
   {
    saved: {
     body_name: 'Consultation', body_slug: 'consultation', body_duration_min: 30,
     body_timezone: 'Europe/Vienna', body_availability: '{"mon":[{"start":"09:00","end":"17:00"}]}',
    },
    holiday: undefined,
    expected: {
     name: 'Consultation', slug: 'consultation', duration_min: 30, timezone: 'Europe/Vienna',
     availability: { mon: [{ start: '09:00', end: '17:00' }] },
    },
   },
  ]) {
   const params = {
    resource: 'Bookings', operation: 'updateBookingEventType', path_id: uuid, ...example.saved,
    ...(example.holiday === undefined ? {} : { optionalFields: { body_public_holidays: example.holiday } }),
   } as INodeParameters;
   const withDefaults = NodeHelpers.getNodeParameters(node.description.properties, params, true, false, { typeVersion: 3 }, node.description);
   assert.ok(withDefaults);
   await node.execute.call(context(withDefaults, send));
   const request = calls.at(-1)!;
   assert.equal(request.method, 'PATCH');
   assert.equal(request.url, `${path}/booking-event-types/${uuid}`);
   assert.deepEqual(request.body, example.expected);
  }
 });
 it('reads and updates the white-label link preview with partial fields and explicit resets', async () => {
  const endpoint = 'https://app.famulor.io/api/v1/custom-domain/link-preview';
  const calls: IHttpRequestOptions[] = [];
  const preview = { effective_title: 'Acme Scheduling', effective_description: null };
  const send = async (request: IHttpRequestOptions) => {
   calls.push(request);
   return { statusCode: 200, body: { data: preview } };
  };
  const read = await node.execute.call(context({
   resource: 'Settings', operation: 'getCustomDomainLinkPreview',
  }, send));
  assert.deepEqual(read[0][0].json, preview);
  assert.equal(calls[0].method, 'GET');
  assert.equal(calls[0].url, endpoint);
  assert.equal(calls[0].body, undefined);

  for (const patch of [
   { link_preview_title: 'Acme Scheduling' },
   { link_preview_description: null },
  ]) {
   await node.execute.call(context({
    resource: 'Settings', operation: 'updateCustomDomainLinkPreview',
    optionalFields: Object.fromEntries(Object.entries(patch).map(([name, value]) => [`body_${name}`, value])),
   }, send));
   const request = calls.at(-1)!;
   assert.equal(request.method, 'PATCH');
   assert.equal(request.url, endpoint);
   assert.deepEqual(request.body, patch);
  }
 });
 it('offers the AssemblyAI speech provider on both assistant update actions',()=>{
  for(const id of ['updateAssistant','replaceAssistant']){
   const action=operations.find(operation=>operation.id===id);assert.ok(action,id);
   const field=action.body?.fields?.find(item=>item.name==='tts_provider');assert.ok(field,id+': tts_provider');
   assert.ok(field.enum?.includes('assemblyai'),id+': assemblyai');
  }
 });
 it('uses one Twilio token field and keeps the saved carrier credential payloads', async () => {
  const operation = operations.find(candidate => candidate.id === 'createCarrierConnection');
  assert.ok(operation);
  const properties = operationProperties(operation);
  const tokenField = properties.find(property => property.name === 'twilioAuthToken');
  assert.ok(tokenField);
  assert.equal(tokenField.typeOptions?.password, true);
  assert.deepEqual(tokenField.displayOptions?.show?.body_carrier, ['twilio']);
  const savedOptions = properties.find(property => property.name === 'optionalFields')?.options;
  for (const name of ['body_auth_token', 'body_regional_auth_token']) {
   const field = savedOptions?.find(option => 'name' in option && option.name === name);
   assert.ok(field && 'type' in field);
   assert.equal(field.type, 'hidden');
  }

  const accountSid = 'AC00000000000000000000000000000001';
  const usToken = 'us1-token-fixture';
  const regionalToken = 'regional-token-fixture';
  const cases = [
   {
    inputs: { optionalFields: { body_account_sid: accountSid, body_auth_token: usToken } },
    expected: { account_sid: accountSid, auth_token: usToken },
   },
   {
    inputs: {
     optionalFields: { body_account_sid: accountSid, body_twilio_voice_region: 'ie1' },
     twilioAuthToken: regionalToken,
    },
    expected: { account_sid: accountSid, twilio_voice_region: 'ie1', regional_auth_token: regionalToken },
   },
   {
    inputs: {
     optionalFields: {
      body_account_sid: accountSid,
      body_auth_token: usToken,
      body_regional_auth_token: regionalToken,
      body_twilio_voice_region: 'ie1',
      body_sip_region: 'global',
     },
    },
    expected: {
     account_sid: accountSid, auth_token: usToken, regional_auth_token: regionalToken,
     twilio_voice_region: 'ie1', sip_region: 'global',
    },
   },
   {
    inputs: {
     optionalFields: { body_source_connection_id: uuid, body_twilio_voice_region: 'au1' },
     twilioAuthToken: regionalToken,
    },
    expected: { source_connection_id: uuid, twilio_voice_region: 'au1', regional_auth_token: regionalToken },
   },
   {
    inputs: { optionalFields: { body_source_connection_id: uuid }, twilioAuthToken: usToken },
    expected: { source_connection_id: uuid, auth_token: usToken },
   },
  ];

  for (const { inputs, expected } of cases) {
   const saved = {
    resource: operation.tag, operation: operation.id, body_name: 'Office', body_carrier: 'twilio', ...inputs,
   } as INodeParameters;
   const defaults = NodeHelpers.getNodeParameters(node.description.properties, saved, true, false, { typeVersion: 3 }, node.description);
   assert.ok(defaults);
   const requests: IHttpRequestOptions[] = [];
   await node.execute.call(context(defaults, async request => {
    requests.push(request);
    return { statusCode: 201, body: { data: { id: uuid } } };
   }));
   assert.equal(requests.length, 1);
   assert.equal(requests[0].url, 'https://app.famulor.io/api/v1/carrier-connections');
   assert.deepEqual(requests[0].body, { name: 'Office', carrier: 'twilio', ...expected });
  }
 });

 it('preserves all 501 upstream 2.5.0 action routes and saved input names, types and requiredness',()=>{
  const baseline=JSON.parse(readFileSync('test/fixtures/v2.5.0-action-inputs.json','utf8')) as {id:string;tag:string;method:string;path:string;fields:ApiField[]}[];
  assert.equal(baseline.length,501);
  for(const saved of baseline){
   const current=operations.find(operation=>operation.id===saved.id);assert.ok(current,saved.id);
   for(const key of ['tag','method','path'] as const)assert.equal(current[key],saved[key],`${saved.id}: ${key}`);
   const fields=[...current.parameters,...(current.body?.fields??[])];
   for(const old of saved.fields){
    const field=fields.find(next=>next.name===old.name&&next.in===old.in);assert.ok(field,`${saved.id}: ${old.name}`);
    for(const key of ['type','format'] as const)assert.equal(field[key],old[key],`${saved.id}: ${old.name} ${key}`);
    assertSavedRequiredness(current,old,field);
   }
   for(const field of fields.filter(field=>field.required))assert.ok(saved.fields.some(old=>old.name===field.name&&old.in===field.in&&old.required),`${saved.id}: added required ${field.name}`);
  }
 });

 it('retains all published v2.1.1 action routes and saved input field names and types',()=>{
  const baseline=JSON.parse(readFileSync('test/fixtures/v2.1.1-action-inputs.json','utf8')) as {id:string;tag:string;method:string;path:string;fields:{name:string;in?:string;type:string;required:boolean}[]}[];
  assert.equal(baseline.length,423);
  for(const saved of baseline){
   const current=operations.find(operation=>operation.id===saved.id);
   assert.ok(current,`Missing saved operation ${saved.id}`);
   for(const key of ['tag','method','path'] as const)assert.equal(current[key],saved[key],`${saved.id}: ${key}`);
   const fields=[...current.parameters,...current.body?.fields??[]];
   for(const field of saved.fields){
    const currentField=fields.find(candidate=>candidate.name===field.name&&candidate.in===field.in);
    assert.ok(currentField,`${saved.id}: missing ${field.name}`);
    if(field.required){
     const name=`${field.in??'body'}_${field.name}`;
     assert.ok(operationProperties(current).some(prop=>prop.name===name),`${saved.id}: lost top-level ${name}`);
    }
    const migratedHistoryFilter=saved.id==='listHistory'&&field.in==='query'&&['type','direction','status','assistant_id','campaign_id'].includes(field.name);
    if(migratedHistoryFilter){
     assert.equal(field.type,'string');assert.equal(currentField.type,'array');
     assert.equal(currentField.style,'form');assert.equal(currentField.explode,false);
    }else assert.equal(currentField.type,field.type,`${saved.id}: type for ${field.name}`);
   }
  }
 });
 it('preserves every saved 2.2.0 route and input while adding compatible operations',()=>{
  const baseline=JSON.parse(readFileSync('test/fixtures/v2.2.0-action-inputs.json','utf8')) as {id:string;tag:string;method:string;path:string;fields:{name:string;in?:string;type:string;required:boolean}[]}[];
  assert.equal(baseline.length,474);
  for(const saved of baseline){
   const current=operations.find(op=>op.id===saved.id)!;assert.ok(current,saved.id);
   for(const key of ['tag','method','path'] as const)assert.equal(current[key],saved[key],saved.id+': '+key);
   const fields=[...current.parameters,...current.body?.fields??[]];
   for(const previous of saved.fields){const field=fields.find(f=>f.name===previous.name&&f.in===previous.in)!;assert.ok(field,saved.id+': '+previous.name);assert.equal(field.type,previous.type);assertSavedRequiredness(current,previous,field);}
   for(const field of fields.filter(f=>f.required))assert.ok(saved.fields.some(f=>f.name===field.name&&f.in===field.in&&f.required),saved.id+': new required field '+field.name);
  }
 });
 for(const id of ['getCallBrowserRecording','getMessagingBrowserRecording'])it(id+': returns exact video bytes as a file',async()=>{
  const operation=operations.find(op=>op.id===id)!;
  const bytes=Buffer.from([0,255,34,128,12]);let received:Buffer|undefined;
  const ctx=context({resource:operation.tag,operation:operation.id,path_id:uuid,path_recordingId:uuid},async req=>{assert.equal(req.encoding,'arraybuffer');assert.equal(req.json,false);return {statusCode:200,body:bytes,headers:{'Content-Type':'VIDEO/WEBM; codecs=vp9'}};});
  ctx.helpers.prepareBinaryData=async(body)=>{received=body as Buffer;return {data:'fixture',mimeType:'video/webm',fileName:'file.webm'};};
  const result=await node.execute.call(ctx);assert.deepEqual(received,bytes);assert.equal(result[0][0].binary?.data.mimeType,'video/webm');
 });
 it('preserves all 510 saved 2.8.0 action routes and input names, types and requiredness',()=>{
  const baseline=JSON.parse(readFileSync('test/fixtures/v2.8.0-action-inputs.json','utf8')) as {id:string;tag:string;method:string;path:string;fields:ApiField[]}[];
  assert.equal(baseline.length,510);
  for(const saved of baseline){
   const current=operations.find(operation=>operation.id===saved.id);assert.ok(current,saved.id);
   for(const key of ['tag','method','path'] as const)assert.equal(current[key],saved[key],`${saved.id}: ${key}`);
   const fields=[...current.parameters,...(current.body?.fields??[])];
   for(const old of saved.fields){
    const field=fields.find(next=>next.name===old.name&&next.in===old.in);assert.ok(field,`${saved.id}: ${old.name}`);
    for(const key of ['type','format'] as const)assert.equal(field[key],old[key],`${saved.id}: ${old.name} ${key}`);
    assertSavedRequiredness(current,old,field);
   }
   for(const field of fields.filter(field=>field.required))assert.ok(saved.fields.some(old=>old.name===field.name&&old.in===field.in&&old.required),`${saved.id}: added required ${field.name}`);
  }
 });
 it('keeps the saved verification Prefix and requires it only for local numbers',async()=>{
  const operation=operations.find(op=>op.id==='submitPhoneNumberVerification')!;
  const props=operationProperties(operation);
  assert.equal(props.find(prop=>prop.name==='body_prefix')?.required,undefined);
  assert.ok(props.some(prop=>prop.name==='body_country'));
  assert.ok(!props.some(prop=>prop.name==='body'));
  const run=async(type:string|undefined,prefix:string|undefined)=>{
   const saved:INodeParameters={resource:operation.tag,operation:operation.id,body_country:'AT',
    body_email:'qa@example.com',
    optionalFields:{body_address:'{"city":"Vienna"}',...(type?{body_type:type}:{})},...(prefix===undefined?{}:{body_prefix:prefix})};
   const defaults=NodeHelpers.getNodeParameters(node.description.properties,saved,true,false,{typeVersion:3},node.description)!;
   const requests:IHttpRequestOptions[]=[];
   await node.execute.call(context(defaults,async req=>{requests.push(req);return {statusCode:201,body:{data:{id:uuid}}};}));
   const body=requests[0].body as Record<string,unknown>;
   assert.deepEqual(body.address,{city:'Vienna'});
   return body;
  };
  assert.equal((await run(undefined,'01')).prefix,'01');
  assert.equal((await run('local','+431')).prefix,'+431');
  for(const type of ['mobile','national']){
   const body=await run(type,undefined);
   assert.equal(body.type,type);
   assert.ok(!Object.hasOwn(body,'prefix'));
   assert.equal((await run(type,'+43664')).prefix,'+43664');
  }
  await assert.rejects(run(undefined,undefined),/area code/);
  await assert.rejects(run('local',' '),/area code/);
 });
 it('keeps saved Messenger token inputs and supports the Business Login Page selection',async()=>{
  const list = {resource:'Messaging',operation:'listMessengerFacebookPages'};
  const requests: unknown[] = [];
  const send = async (req: IHttpRequestOptions) => {
   requests.push(req.body);
   return {statusCode:200,body:{data:{pages:[{id:'123',name:'Support',page_selection:'opaque-selection'}]}}};
  };
  await node.execute.call(context({...list,body_access_token:'saved-facebook-token'},send));
  const result = await node.execute.call(context({...list,optionalFields:{body_code:'facebook-code'}},send));
  const selected = (result[0][0].json.pages as {page_selection: string}[])[0];
  await node.execute.call(context({
   resource:'Messaging',operation:'completeMessengerFacebookLogin',
   body_assistant_id:uuid,body_page_id:'123',optionalFields:{body_page_selection:selected.page_selection},
  },send));
  assert.deepEqual(requests,[
   {access_token:'saved-facebook-token'},
   {code:'facebook-code'},
   {assistant_id:uuid,page_id:'123',page_selection:'opaque-selection'},
  ]);
 });
 it('offers the dashboard pin option on create and update',()=>{
  for(const id of ['createDashboard','updateDashboard']){
   const action=operations.find(operation=>operation.id===id);assert.ok(action,id);
   const field=action.body?.fields?.find(item=>item.name==='pinned');assert.ok(field,id+': pinned');
   assert.equal(field.type,'boolean');assert.equal(field.required,false);
  }
 });
 it('reads and updates anonymous call blocking using the workspace setting',()=>{
  for(const [id,method] of [['getAnonymousCallBlocking','GET'],['updateAnonymousCallBlocking','PATCH']]){
   const action=operations.find(op=>op.id===id);
   assert.ok(action);
   assert.equal(action.path,'/settings/anonymous-calls');
   assert.equal(action.method,method);
   if(method==='PATCH'){
    const field=action.body?.fields?.find(item=>item.name==='block_anonymous_calls');
    assert.equal(field?.type,'boolean');
    assert.equal(field?.required,true);
   }
  }
 });
 it('registers 563 native choices and preserves saved v2 action and webhook nodes',()=>{
  assert.equal(operations.length,563);assert.equal(catalogSource.count,563);
  const choices=node.description.properties.filter(prop=>prop.name==='operation').flatMap(prop=>prop.options??[]);
  assert.equal(choices.length,563);
  assert.equal(new Set(operations.map(operation=>operation.id )).size,563);
  assert.equal(new Famulor().getNodeType(2).description.version,2);
  assert.equal(new Famulor().getNodeType().description.version,3);
  assert.equal(new FamulorTrigger().getNodeType(2).description.version,2);
  assert.equal(new FamulorTrigger().getNodeType().description.version,4);
 });
 it('executes saved v2 call parameters with their original request and output shape',async()=>{
  const legacy=new Famulor().getNodeType(2);
  const requests:IHttpRequestOptions[]=[];
  const result=await legacy.execute!.call(context({resource:'call',operation:'make',assistantId:uuid,toNumber:'+4915123456789',additionalFields:{phoneNumberId:uuid,lead:'{"name":"Legacy"}'}},async req=>{requests.push(req);return {data:{id:'saved-call'}};}));
  assert.equal(requests[0].method,'POST');assert.equal(requests[0].url,'https://app.famulor.io/api/v1/calls');
  assert.deepEqual(requests[0].body,{assistant_id:uuid,to_number:'+4915123456789',phone_number_id:uuid,lead:{name:'Legacy'}});
  assert.deepEqual(result,[[{json:{id:'saved-call'},pairedItem:{item:0}}]]);
 });
 for(const operation of operations.filter(operation=>!operation.body?.multipart))it(`${operation.id}: executes the registered action with actual n8n builder defaults`,async()=>{
  const required:Record<string,unknown>={resource:operation.tag,operation:operation.id};
  for(const field of operation.parameters.filter(field=>field.required))required[`${field.in}_${field.name}`]=sample(field);
  for(const field of operation.body?.fields?.filter(field=>field.required)??[])required[`body_${field.name}`]=sample(field);
  if(operation.id==='submitPhoneNumberVerification')required.body_prefix='01';
  if(operation.body?.required&&!operation.body.fields)required.body={};
  const defaults=NodeHelpers.getNodeParameters(node.description.properties,required as INodeParameters,true,false,{typeVersion:3},node.description)!;
  assert.deepEqual(defaults.optionalFields??{},{});
  const requests:IHttpRequestOptions[]=[];
  const result=await node.execute.call(context(defaults,async request=>{requests.push(request);return {statusCode:200,body:operation.binary?Buffer.from('audio'):{data:{id:'result'}}};}));
  assert.equal(requests.length,1);
  const req=requests[0];
  assert.equal(req.method,operation.method);
  assert.equal(req.disableFollowRedirect,true);
  assert.equal(new URL(req.url).origin,'https://app.famulor.io');
  assert.equal(new URL(req.url).pathname,'/api/v1'+operation.path.replace(/\{([^}]+)\}/g,(_,key:string)=>encodeURIComponent(String(required[`path_${key}`]))));
  if(operation.body?.fields){
   const expected=Object.fromEntries(operation.body.fields.filter(field=>Object.hasOwn(required,`body_${field.name}`)).map(field=>[field.name,required[`body_${field.name}`]]));
   assert.deepEqual(req.body,operation.body.required||Object.keys(expected).length?expected:undefined);
  }
  assert.deepEqual(result[0][0].pairedItem,{item:0});
  if(operation.binary)assert.equal(result[0][0].binary?.data.mimeType,operation.binaryContentType);else assert.equal(result[0][0].json.id,'result');
 });
 it('executes saved History text filters and resource locators as well as current arrays',async()=>{
  const operation=operations.find(operation=>operation.id==='listHistory')!;
  for(const optionalFields of [
   {query_type:'call,avatar',query_direction:'inbound',query_status:'completed,failed',query_assistant_id:{mode:'id',value:uuid},query_campaign_id:uuid},
   {query_type:['call','avatar'],query_direction:['inbound'],query_status:'["completed","failed"]',query_assistant_id:[uuid],query_campaign_id:[uuid]},
  ]){
   const defaults=NodeHelpers.getNodeParameters(node.description.properties,{resource:operation.tag,operation:operation.id,optionalFields} as INodeParameters,true,false,{typeVersion:3},node.description)!;
   const requests:IHttpRequestOptions[]=[];
   await node.execute.call(context(defaults,async req=>{requests.push(req);return {statusCode:200,body:{data:[]}};}));
   const query=Object.fromEntries(new URL(requests[0].url).searchParams);
   assert.deepEqual(query,{type:'call,avatar',direction:'inbound',status:'completed,failed',assistant_id:uuid,campaign_id:uuid});
  }
 });
 it('does not accept legacy text as an array request body',()=>{
  const operation:Parameters<typeof famulorV3Api.buildRequest>[0]['operation']={id:'fixture',method:'POST',path:'/test',summary:'Test',description:'Test',tag:'Test',parameters:[],body:{required:true,fields:[{name:'items',type:'array',required:true}]}};
  assert.throws(()=>famulorV3Api.buildRequest({operation,node:context({},async()=>({})).getNode(),values:{body_items:'a,b'}}),/valid array/);
 });
 it('executes saved avatar style filters and named catalog styles', async () => {
  const operation = operations.find(operation => operation.id === 'listAvatarCatalog')!;
  for (const style of ['custom', 'Studio, North']) {
   const saved = { resource: operation.tag, operation: operation.id, optionalFields: { query_style: style } };
   const params = NodeHelpers.getNodeParameters(node.description.properties, saved, true, false, {typeVersion:3}, node.description)!;
   const requests: IHttpRequestOptions[] = [];
   await node.execute.call(context(params, async req => {
    requests.push(req);
    return {statusCode:200, body:{data:{avatars:[],styles:[style]}}};
   }));
   assert.equal(new URL(requests[0].url).searchParams.get('style'), style);
  }
 });
 it('preserves saved custom-domain address inputs and allows new hosted addresses',async()=>{
  const operation=operations.find(operation=>operation.id==='createEmailAddress')!;
  for(const savedDomain of [uuid,undefined]){
   const saved={resource:operation.tag,operation:operation.id,body_local_part:'support',...(savedDomain?{body_domain_id:savedDomain}:{optionalFields:{body_hosted:true}})};
   const defaults=NodeHelpers.getNodeParameters(node.description.properties,saved,true,false,{typeVersion:3},node.description)!;
   const requests:IHttpRequestOptions[]=[];
   await node.execute.call(context(defaults,async req=>{requests.push(req);return {statusCode:200,body:{data:{id:uuid}}};}));
   assert.deepEqual(requests[0].body,{local_part:'support',...(savedDomain?{domain_id:savedDomain}:{hosted:true})});
  }
 });
 it('does not change phone-number call permissions when only the label is updated',async()=>{
  const op=operations.find(op=>op.id==='updatePhoneNumber')!;
  const requests:IHttpRequestOptions[]=[];
  await node.execute.call(context({resource:op.tag,operation:op.id,path_id:uuid,optionalFields:{body_label:'QA'}},async req=>{requests.push(req);return {statusCode:200,body:{data:{id:uuid}}};}));
  assert.deepEqual(requests[0].body,{label:'QA'});
 });
 it('preserves intentional false, zero and explicit clearing values',()=>{
  const operation={id:'fixture',method:'PATCH',path:'/assistants/{id}',summary:'Fixture',description:'Fixture',tag:'Fixture',parameters:[{name:'id',in:'path',required:true,type:'string'}],body:{required:true,fields:[{name:'enabled',required:false,type:'boolean'},{name:'limit',required:false,type:'number'},{name:'tags',required:false,type:'array'},{name:'name',required:false,type:'string'},{name:'greeting',required:false,type:'string'}]}};
  assert.deepEqual(famulorV3Api.buildRequest({operation,node:context({},async()=>({})).getNode(),values:{path_id:uuid,body_enabled:false,body_limit:0,body_tags:[],body_name:'',body_greeting:null}}).body,{enabled:false,limit:0,tags:[],name:'',greeting:null});
 });
 it('preserves JSON objects with mode and value keys instead of unwrapping them as locators',()=>{
  const operation=operations.find(op=>op.id==='createCall')!;
  const variables={mode:'test',value:'text'};
  assert.deepEqual((famulorV3Api.buildRequest({operation,node:context({},async()=>({})).getNode(),values:{body_assistant_id:uuid,body_to_number:'+4915123456789',body_variables:variables}}).body as Record<string,unknown>).variables,variables);
  assert.deepEqual((famulorV3Api.buildRequest({operation,node:context({},async()=>({})).getNode(),values:{body_assistant_id:{mode:'id',value:uuid},body_to_number:'+4915123456789',body_variables:JSON.stringify(variables)}}).body as Record<string,unknown>).variables,variables);
 });
 it('pairs every output and continue-on-fail error to its input item',async()=>{
  const op=operations.find(op=>op.id==='getMe')!;
  const result=await node.execute.call(context({resource:op.tag,operation:op.id},async()=>{throw new Error('Bearer sensitive-key');},2,true));
  assert.deepEqual(result[0].map(item=>item.pairedItem),[{item:0},{item:1}]);
  assert.ok(result[0].every(item=>!JSON.stringify(item.json).includes('sensitive-key')));
 });
 it('rejects redirects without retrying a write',async()=>{
  const operation=operations.find(op=>op.id==='createCall')!;
  let calls=0;
  await assert.rejects(node.execute.call(context({resource:operation.tag,operation:operation.id,body_assistant_id:uuid,body_to_number:'+4915123456789'},async()=>{calls++;return {statusCode:302,body:{}};})),/request failed/);
  assert.equal(calls,1);
 });
 it('explains the real n8n service-account rejection for personal credit warnings without leaking transport details',async()=>{
  const op=operations.find(op=>op.id==='getCreditNotificationPreferences')!;
  const error=new NodeApiError({name:'Famulor',typeVersion:3} as never,{message:'Bearer sensitive-key',httpCode:'403'});
  await assert.rejects(node.execute.call(context({resource:op.tag,operation:op.id},async()=>{throw error;})),(failure:unknown)=>{
   assert.ok(failure instanceof Error);
   assert.match(failure.message,/HTTP 403/);
   assert.match(failure.message,/user-owned credential/);
   assert.match(failure.message,/Service-account keys/);
   assert.ok(!failure.message.includes('sensitive-key'));
   return true;
  });
 });
 it('keeps safe HTTP diagnostics for full non-success responses and string status codes',async()=>{
  for(const error of [{response:{status:'429',data:{message:'Bearer sensitive-key'}}},{statusCode:401},{httpCode:'402'}]) {
   const status=Number('httpCode' in error?error.httpCode:'statusCode' in error?error.statusCode:error.response!.status);
   await assert.rejects(famulorV3Api.request(context({},async()=>{throw error;}),{method:'GET',path:'/me'}),new RegExp(`HTTP ${status}`));
  }
  await assert.rejects(famulorV3Api.request(context({},async()=>({statusCode:302,body:{}})),{method:'POST',path:'/calls'}),/HTTP 302/);
 });
 it('preserves the audio response MIME and selects the matching filename',async()=>{
  const op=operations.find(op=>op.binary)!;
  const values:Record<string,unknown>={resource:op.tag,operation:op.id};
  for(const field of op.parameters.filter(field=>field.required))values[`${field.in}_${field.name}`]=sample(field);
  const result=await node.execute.call(context(values,async()=>({statusCode:200,headers:{'content-type':'audio/ogg'},body:Buffer.from('audio')})));
  assert.equal(result[0][0].binary?.data.mimeType,'audio/ogg');assert.equal(result[0][0].binary?.data.fileName,'audio.ogg');
 });
 it('rejects unsafe origins and path traversal before transmitting credentials',()=>{
  for(const origin of ['http://app.famulor.io','https://user:password@app.famulor.io','https://app.famulor.io:444','https://app.famulor.io/other'])assert.throws(()=>safeBaseUrl(context({},async()=>({})).getNode(),origin));
  const operation=operations.find(op=>op.id==='getCall')!;
  for(const path of ['..','../me','%2e%2e','x/y'])assert.throws(()=>famulorV3Api.buildRequest({operation,node:context({},async()=>({})).getNode(),values:{path_id:path}}));
 });
});


describe('SMS with optional RCS',()=>{
 it('uploads real multipart bytes from an input binary field without JSON encoding',async()=>{
  const operation=operations.find(operation=>operation.id==='uploadSmsRcsAsset')!;
  assert.equal(operation.body?.multipart,true);
  const requests:IHttpRequestOptions[]=[];
  const ctx=context({resource:operation.tag,operation:operation.id,body_kind:'logo',body_file:'brand'},async request=>{
   requests.push(request);return {statusCode:201,body:'{"data":{"url":"https://example.com/logo.png"}}'};
  });
  ctx.getInputData=()=>[{json:{},binary:{brand:{data:'',mimeType:'image/png',fileName:'logo.png'}}}];
  ctx.helpers.getBinaryDataBuffer=async()=>Buffer.from([137,80,78,71]);
  const result=await node.execute.call(ctx);
  assert.equal(requests.length,1);assert.equal(requests[0].json,false);
  const body=requests[0].body;assert.ok(Buffer.isBuffer(body));
  assert.ok(body.includes(Buffer.from([137,80,78,71])));assert.ok(body.includes(Buffer.from('name="kind"\r\n\r\nlogo')));
  assert.match(String(requests[0].headers?.['Content-Type']),/^multipart\/form-data; boundary=famulor-/);
  assert.equal(result[0][0].json.url,'https://example.com/logo.png');
 });
 it('resolves company names and SMS connection selections through their real list envelopes',async()=>{
  const sender=resources.find(resource=>resource.path==='/sms/rcs/senders')!;
  const data={senders:[{id:uuid,profile:{name:'Example'},countries:['DE','AT']}],countries:['DE','AT'],default_country:'AT',pending_countries:['US']};
  const ctx=context({},async request=>{
   assert.match(request.url,/\/sms\/rcs\/senders$/);return {statusCode:200,body:{data}};
  }) as unknown as ILoadOptionsFunctions;
  assert.deepEqual(await resourceOptions({context:ctx,resource:sender}),{options:[{label:`Example (${uuid})`,value:uuid}]});
  const list=await node.execute.call(context({resource:'SMS',operation:'listSmsRcsSenders'},async request=>{
   assert.equal(request.method,'GET');assert.match(request.url,/\/sms\/rcs\/senders$/);return {statusCode:200,body:{data}};
  }));
  assert.deepEqual(list[0][0].json,data);
  const send=operations.find(operation=>operation.id==='sendSmsFromConnector')!;
  assert.equal(resourceFor({operation:send,field:send.parameters[0]})?.path,'/messaging-connectors');
 });
 it('keeps saved draft and booking mappings and passes new optional RCS country and review inputs',async()=>{
  const senderPath=`/sms/rcs/senders/${uuid}`;
  const profile={name:'Example'};
  const updatedAt='2026-11-06T10:00:00Z';
  const cases=[
   {operation:'createSmsRcsSender',method:'POST',path:'/sms/rcs/senders',inputs:{body_profile:JSON.stringify(profile),optionalFields:{body_countries:'["DE"]'}},body:{profile,countries:['DE']}},
   {operation:'updateSmsRcsSender',method:'PATCH',path:senderPath,inputs:{path_id:uuid,body_profile:JSON.stringify(profile),body_details:'{}',optionalFields:{body_countries:'["DE","AT"]'}},body:{profile,details:{},countries:['DE','AT']}},
   {operation:'updateSmsRcsSender',method:'PATCH',path:senderPath,inputs:{path_id:uuid,body_profile:JSON.stringify(profile),body_details:'{}'},body:{profile,details:{}}},
   {operation:'submitSmsRcsSender',method:'POST',path:`${senderPath}/submit`,inputs:{path_id:uuid,body_confirmed_setup_credits:500},body:{confirmed_setup_credits:500}},
   {operation:'submitSmsRcsSender',method:'POST',path:`${senderPath}/submit`,inputs:{path_id:uuid,body_confirmed_setup_credits:500,optionalFields:{body_expected_updated_at:updatedAt}},body:{confirmed_setup_credits:500,expected_updated_at:updatedAt}},
  ];
  for(const {operation,method,path,inputs,body} of cases){
   const requests:IHttpRequestOptions[]=[];
   await node.execute.call(context({resource:'SMS',operation,...inputs},async request=>{
    requests.push(request);return {statusCode:200,body:{data:{id:uuid}}};
   }));
   assert.equal(requests.length,1);
   assert.equal(requests[0].method,method);
   assert.equal(requests[0].url,`https://app.famulor.io/api/v1${path}`);
   assert.deepEqual(requests[0].body,body);
  }
 });
});


it('preserves explicit true and false incoming RCS default choices as optional connector fields',async()=>{
 const operation=operations.find(operation=>operation.id==='updateMessagingConnector')!;
 const requests:IHttpRequestOptions[]=[];
 for(const choice of [true,false])await node.execute.call(context({resource:operation.tag,operation:operation.id,path_id:uuid,optionalFields:{body_rcs_default_connector:choice}},async request=>{requests.push(request);return {statusCode:200,body:{data:{id:uuid}}};}));
 assert.deepEqual(requests.map(request=>request.body),[{rcs_default_connector:true},{rcs_default_connector:false}]);
});

describe('Campaign Dialer actions',()=>{
 it('launches with the compliance confirmation, a schedule and the reviewed sequence version',async()=>{
  const operation=operations.find(operation=>operation.id==='launchCampaign')!;
  assert.equal(resourceFor({operation,field:operation.parameters[0]})?.path,'/campaigns');
  const requests:IHttpRequestOptions[]=[];
  await node.execute.call(context({resource:operation.tag,operation:operation.id,path_id:{mode:'id',value:uuid},body_compliance_attestation:true,optionalFields:{body_start_at:'2026-11-20T09:00:00+01:00',body_sequence_hash:'abc123'}},async request=>{requests.push(request);return {statusCode:200,body:{data:{campaign_id:uuid,status:'scheduled'}}};}));
  assert.equal(requests[0].method,'POST');assert.equal(new URL(requests[0].url).pathname,`/api/v1/campaigns/${uuid}/launch`);
  assert.deepEqual(requests[0].body,{compliance_attestation:true,start_at:'2026-11-20T09:00:00+01:00',sequence_hash:'abc123'});
 });
 it('keeps a saved Start Campaign without a body and pauses or resumes by campaign',async()=>{
  const requests:IHttpRequestOptions[]=[];
  const send=async(request:IHttpRequestOptions)=>{requests.push(request);return {statusCode:200,body:{data:{campaign_id:uuid,status:'running'}}};};
  await node.execute.call(context({resource:'Campaigns',operation:'startCampaign',path_id:uuid},send));
  await node.execute.call(context({resource:'Campaigns',operation:'pauseCampaign',path_id:uuid},send));
  await node.execute.call(context({resource:'Campaigns',operation:'resumeCampaign',path_id:uuid,optionalFields:{body_compliance_attestation:true}},send));
  assert.deepEqual(requests.map(request=>[new URL(request.url).pathname,request.body]),[[`/api/v1/campaigns/${uuid}/start`,undefined],[`/api/v1/campaigns/${uuid}/pause`,undefined],[`/api/v1/campaigns/${uuid}/resume`,{compliance_attestation:true}]]);
 });
 it('reads campaign analytics for a period without sending a body',async()=>{
  const requests:IHttpRequestOptions[]=[];
  await node.execute.call(context({resource:'Campaigns',operation:'getCampaignAnalytics',path_id:uuid,optionalFields:{query_from:'2026-11-01',query_to:'2026-11-08'}},async request=>{requests.push(request);return {statusCode:200,body:{data:{available:true,kpis:{dialed:3}}}};}));
  const url=new URL(requests[0].url);
  assert.equal(url.pathname,`/api/v1/campaigns/${uuid}/analytics`);assert.equal(url.searchParams.get('from'),'2026-11-01');assert.equal(url.searchParams.get('to'),'2026-11-08');
  assert.equal(requests[0].body,undefined);
 });
});

it('can enable and disable the Gmail or Outlook workspace signature independently', async () => {
 const requests:IHttpRequestOptions[]=[];
 for(const choice of [true,false]) {
  await node.execute.call(context({resource:'Messaging',operation:'updateMessagingConnector',path_id:uuid,optionalFields:{body_use_workspace_signature:choice}},async request=>{
   requests.push(request);
   return {statusCode:200,body:{data:{id:uuid}}};
  }));
 }
 assert.deepEqual(requests.map(request=>request.body),[{use_workspace_signature:true},{use_workspace_signature:false}]);
});

it('preserves the inbound assignment and its expected destination on number and Loop updates', async () => {
 const requests:IHttpRequestOptions[]=[];
 const assignment={assistant_id:uuid,expected_target:null};
 for (const [resource,operation] of [['Phone Numbers','updatePhoneNumber'],['Famulor Loop','setLoopNumberRoute']]) {
  const values=operation==='setLoopNumberRoute'?{body_target_type:'assistant',body_target_id:uuid}:{};
  await node.execute.call(context({resource,operation,path_id:uuid,...values,optionalFields:{body_inbound_assignment:JSON.stringify(assignment)}},async request=>{
   requests.push(request);
   return {statusCode:200,body:{data:{id:uuid}}};
  }));
 }
 assert.deepEqual(requests.map(request=>request.body),[
  {inbound_assignment:assignment},
  {target_type:'assistant',target_id:uuid,inbound_assignment:assignment},
 ]);
});

it('checks Milian suggestions without writing and sends an explicit workspace opt-out', async () => {
 const requests:IHttpRequestOptions[]=[];
 for(const operation of ['getMilianAutopilot','getMilianSuggestion','updateMilianAutopilot']) {
  await node.execute.call(context({resource:'Milian',operation,body_enabled:false},async request=>{
   requests.push(request);
   return {statusCode:200,body:{data:operation==='getMilianSuggestion'?{suggestion:null}:{enabled:false}}};
  }));
 }
 assert.deepEqual(requests.map(({method,url,body})=>[method,new URL(url).pathname,body]),[
  ['GET','/api/v1/settings/milian-autopilot',undefined],
  ['GET','/api/v1/milian/suggestion',undefined],
  ['PATCH','/api/v1/settings/milian-autopilot',{enabled:false}],
 ]);
});
