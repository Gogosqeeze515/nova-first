// Local-only fixture. Keep the real identity check and gateway validation, but
// never write simulated counts to Supabase or log prompts.
export function previewEnv({url,key}){
  const totals=new Map()
  return {
    APP_ORIGINS:'http://localhost:3000,http://127.0.0.1:3000',
    SUPABASE_URL:url,SUPABASE_PUBLISHABLE_KEY:key,
    AI:{async run(_, {messages}){
      const isCode=messages[0].content.startsWith('You are Reepd Code')
      const sample=isCode?'This is a simulated code review. Your file is unchanged.':
        'Your message reached the local Reepd preview. This is a simulated reply. Open Usage to see how a request is counted.'
      return {response:sample,usage:{prompt_tokens:24,completion_tokens:isCode?12:26}}
    }},
    preview:{
      record({user_id,feature,input_tokens,output_tokens}){
        const row=totals.get(user_id)||{chat:0,code:0}
        row[feature]+=input_tokens+output_tokens
        totals.set(user_id,row)
        return true
      },
      read(id){return totals.get(id)||{chat:0,code:0}}
    }
  }
}
