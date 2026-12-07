// Merge the test case with the model's answer and classify the call outcome.
const { prompt, ...base } = $('Build prompt').first().json;
const r = $input.first().json || {};

let status = 'ok';
let errorMsg = '';
let content = r?.choices?.[0]?.message?.content ?? '';
if (typeof content !== 'string') content = JSON.stringify(content);
// Some models return their reasoning inline: keep only the final answer
content = content.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();

if (r.error) {
  status = 'api_error';
  const e = r.error;
  errorMsg = (typeof e === 'string' ? e : (e.message || JSON.stringify(e))).slice(0, 300);
} else if (!r.choices) {
  status = 'unexpected_response';
  errorMsg = JSON.stringify(r).slice(0, 300);
} else if (!content) {
  status = 'empty_answer';
}

return [{ json: {
  ...base,
  status,
  error_msg: errorMsg,
  answer_ok: status === 'ok',
  finish_reason: r?.choices?.[0]?.finish_reason ?? '',
  tokens_out: r?.usage?.completion_tokens ?? '',
  answer: content,
}}];
