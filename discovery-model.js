// Shared vocabulary for the public questionnaire and the Pages Function.
export const groups = [
  ['Branding & packaging', ['Brand strategy and positioning', 'Visual identity and logo refinement', 'Brand naming', 'Packaging design']],
  ['Content & campaigns', ['Product photography and editorial visuals', 'Product visualisation', 'UGC-style advertising', 'Reels and campaign films', 'Advertising creative', 'Social media management']],
  ['Digital & growth', ['Website and e-commerce design', 'SEO and search visibility', 'Paid advertising management', 'Analytics and conversion tracking', 'Email marketing', 'CRM and business automation', 'AI assistants and custom digital solutions']],
  ['Need a little guidance?', ['I’d like help choosing the right services']]
];
export const choices = {
  stage: ['Pre-launch','Newly launched','Established','Rebranding','Expanding'],
  work: groups.flatMap(([, names]) => names),
  challenge: ['My brand lacks a clear identity','My packaging needs improvement','I need to grow sales','My website is not converting','My brand is hard to find in search','My content is not attracting customers','I need a stronger launch campaign','I want to automate repetitive work','I need ongoing creative support','Other'],
  currency: ['USD','EUR','GBP'],
  budget: ['Under 1,000','1,000–2,500','2,500–5,000','5,000–10,000','10,000+','I would prefer to discuss my budget'],
  timeline: ['Ready to start immediately','Within one month','Within three months','Exploring possibilities'],
  support: ['One-time project','Ongoing monthly support','Both']
};
export function budgetLabel(currency, range) {
  const sign = {USD:'$', EUR:'€', GBP:'£'}[currency];
  return range.replace(/\d[\d,]*/g, amount => sign + amount);
}
export const limits = {name:90, company:110, email:160, site:220, product:600, challengeExtra:160, links:800, details:1200, requirements:800};
export const emailOK = s => /^[^\s@<>,;:"\\()[\]]+@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,63}$/i.test(s);
export function entries(d) {
  return [
    ['About you',[d.name,d.company,d.email,d.site]],
    ['Your brand today',[d.stage]],
    ['Creative services',d.work],
    ['Product',[d.product]],
    ['Biggest challenge',[d.challenge,d.challengeExtra]],
    ['Investment',[d.currency + ' · ' + budgetLabel(d.currency,d.budget)]],
    ['Timeline',[d.timeline,d.support]],
    ['Creative vision',[d.links && 'Inspiration — '+d.links,d.details && 'Details — '+d.details,d.requirements && 'Requirements — '+d.requirements]]
  ];
}
