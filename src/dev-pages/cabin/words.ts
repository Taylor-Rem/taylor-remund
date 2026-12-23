// @ts-nocheck
// Everything he says. He writes; he never speaks. Provisional: Taylor has not read these.
export const LINES = {
  spring: ['Did you take my spring?', 'It is copper. It is mine. It was on the bench.'],
  // coming in: the first message, in two parts (the second is Taylor's), and what he says to somebody he knows
  first: ['Sup.', 'What can I do for you this time?'],
  back: { soon: ['That was quick.', 'Forget something?'], today: ['You again. Good.', 'Back, then.'], yesterday: ['Back, then. I kept the fire in.', 'You again. Mind the snow off your boots.'], days: (n) => `${n} days. I was not counting.` },
  // what he says of the weather: when he is watching it, and when he is asked
  watching: { snow: 'Hm? It is snowing.', rain: 'I have a drop. It is winning.', fog: 'Looking at where the town was.', storm: 'Shh. Another one is coming.', lights: 'Look up.', stars: 'Counting. I lost my place.', dusk: 'The light is going. I like to see it off.', day: 'Watching the gondola. It does the one thing.' },
  weather: { snow: 'All night, by the look of it.', rain: 'Wet. I checked.', fog: 'There is a town over there. You will have to trust me.', storm: 'Good, is it not?', lights: 'Green, mostly. Go and look.', stars: 'Clear. Cold. Somebody left all the lights on.', dusk: 'Going. Give it ten minutes.', day: 'Fine out. I am in.' },
  held: ['You are holding me.', 'I am in your hand. Look down.', 'Bold, to text the raccoon you are dangling.'],
  beside: ['Patch speaking.'], asleep: ['...what.', 'I was asleep. It was going very well.', 'mm.'], air: ['Bit busy.'], piano: ['I was ONE note from the end.', 'Mid-phrase. Go on.'], work: ['Working. Go on.', 'Paws full. What.'], tin: ['Head in a tin. Go on.'], sip: ['Mid-sip.'], fire: ['Yes?', 'I am warm. Make it good.'], invent: ['Not now. You know what you did.'], tower: ['Nothing. Why.'], coffee: ['Already carrying it.'], any: ['Go on.', 'Yes?', 'What.'],
  after: ['After the coffee.', 'One thing at a time. Coffee first.'], made: ['Taylor. I supervised.'], hurt: ['Hurt? That was the good bit.', 'I am made of better stuff than your floor.'],
  hello: ['Hello yourself.', 'Evening.'], where: { bench: 'At the bench. Where else.', hall: 'By the sofa. Walking. Do not wait up.', fire: 'By the fire. You should try it.', loft: 'Upstairs.', beside: 'Turn your head.' },
  doing: { coffee: 'Your coffee. You ordered it. Remember?', work: 'Making a bird slightly better.', fire: 'Being warm.', sip: 'Having a coffee. Mine. Yours costs a text.', nap: 'I was sleeping.', piano: 'Practising. Badly. Privately.', rummage: 'Looking for something I will know when I find.', beside: 'Sitting with you.', look: 'Somebody knocked something over.', fetch: 'Getting my spring. Again.', invent: 'Engineering around you.', tower: 'Nothing.', think: 'Thinking. It is like working but warmer.', any: 'This and that.' },
  come: ['Coming.', 'Fine. Clear a landing.'], here: ['I am here. I am right here.'], play: ['Any requests? No. Good.', 'If you insist.'], sleep: ['Finally, an instruction I respect.'], dowork: ['I was going to anyway.'], sorry: ['Hm.', 'Noted. Not forgiven. Fine, forgiven.'], thanks: ['Yes, well.', 'You may say it twice.'], love: ['...', 'Do not tell the bird.'], night: ['Leave the fire on.'], lonely: ['Not with you throwing my things about.'], joke: ['Your aim.'], who: ['Patch. Engineer. I live here. You are visiting.'], stop: ['Stopping. Reluctantly.'], tidy: ['Whose mess is it, I wonder.'], noise: ['Which one.'], spring_yes: ['I KNEW it.', 'I have it written down now.'], spring_no: ['Interesting. The board says otherwise.'], bird: ['She is called the wren. She is not finished.'], throw: ['You will have to come and get me first.'], good: ['I know.', 'Go on.'], bad: ['And yet, here you are.'],
  lost: ['Not a thing I do. Yet.', 'I read that twice. No.', 'Is that a drink?', 'Try coffee. I understand coffee.'],
  order: ['Fine.', 'On it.', 'One coffee. Naturally I am the only one qualified.', 'Noted. Unfortunately.'], cant: (w) => `Cannot do all of that. I keep losing "${w}". Closest I have got, or change your mind?`, wait: ['Still making the last one.'], silence: ['I am taking that as a yes.', 'Silence. Bold. Fine, my way.'], yours: ['You asked for it.', 'Your floor.'],
  drained: ['You are welcome.'], some: ['Most of it. You are welcome.'], little: ['It was a full one when I left.', 'Some of it. The floor had the rest.'], short: ['Not a drop spilt. You are welcome.'], loops: ['Did you see the loops? Tell me you saw the loops.'], fine: ['There. Coffee.', 'You are welcome.', 'Do not say I never.'],
  bye: ['Right.', 'Back to it.'], moved: ['You moved. I went to where you were.'], gone: ['Are you there.'],
};
export const say = (k) => { const l = LINES[k]; return Array.isArray(l) ? l[Math.floor(Math.random() * l.length)] : l; };
/** The bench's own words, and his about what is on it. Provisional too; what a card says of Taylor's work is not here, it is the résumé's. */
export const BENCH = {
  wren: 'Patch is making a bird. It has wheels. He says it is nearly finished, and has said so for some time.',
  blank: 'Taylor has not written this card yet. What it says about his work has to come from him.',
  toy: 'On the bench is a toy of it.', coming: 'It is on its way up.',
  trays: ['That one is mine. Mind the bird.', 'That one has a day job. Hold on.', 'He has not told me what to say about that one. Hold on.', 'Three of them. They argue. Hold on.'],
  all: ['Top drawer. Real ones, all of them.', 'His, not mine. They are in the drawers.'], drawer: ['In the drawer. Here.', 'That one is on paper.'], midair: 'Something is on the hook already. One tray at a time.',
  bell: ['WHAT.', 'I can hear the bell. Everyone can hear the bell.'], brake: ['I put the brake on. I am WORKING. (It is the red lever. I do not know who I think I am stopping.)'], finished: ['You finished it. Hm. Adequate.', 'I was going to do that.'],
};
