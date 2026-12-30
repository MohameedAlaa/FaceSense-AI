import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Ring from '../components/analyze/Ring';
import Scores from '../components/analyze/Scores';
import Logo from '../components/brand/Logo';
import { buttonClass, chipClass } from '../components/common/Button';
import Reveal, { CountUp } from '../components/common/Reveal';
import FaceMesh from '../components/face/FaceMesh';
import metrics from '../data/model-metrics.json';
import { useAuth } from '../hooks/useAuth';
import { EMOTIONS, TONES, percent } from '../lib/emotions';

// What the model really answers for public/demo/portrait.jpg
const BOX = { x: 182, y: 122, w: 168, h: 209 };
const SCORES = { neutral: 0.6306, angry: 0.134, sad: 0.1176, fear: 0.05, surprise: 0.0354, happy: 0.0299, disgust: 0.0024 };

const { labels, test_confusion: confusion, test_without_training_duplicates: unseen } = metrics;
const RIGHT = Object.fromEntries(labels.map((label, i) => [label, confusion[i][i] / confusion[i].reduce((a, b) => a + b)]));
const BEST_FIRST = [...labels].sort((a, b) => RIGHT[b] - RIGHT[a]);
const TOUR = ['happy', 'surprise', 'angry', 'sad', 'fear', 'disgust', 'neutral'];
const FACES = { happy: 'a happy', surprise: 'a surprised', angry: 'an angry', sad: 'a sad', fear: 'a fearful', disgust: 'a disgusted', neutral: 'a neutral' };

const STEPS = [
  ['Find the face', 'A detector sweeps the photo and locks on to every face, including small and tilted ones.'],
  ['Cut it out', 'Each face becomes its own square. The rest of the photo is no longer needed.'],
  ['See what the model sees', 'One network gets the face as 48 by 48 grey pixels. A second one gets it in colour.'],
  ['Score seven expressions', 'Each network gives every expression a score, and the two answers are blended into one.'],
];

function Hero() {
  const [emotion, setEmotion] = useState('neutral');
  const [picked, setPicked] = useState(false);

  useEffect(() => {
    if (picked) return undefined;
    let next = 0;
    const show = () => setEmotion(TOUR[next++ % TOUR.length]);
    const first = setTimeout(show, 2200);
    const timer = setInterval(show, 3600);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [picked]);

  return (
    <section
      style={{ '--tone': TONES[emotion] }}
      className="relative mx-auto grid max-w-[90rem] items-center gap-x-6 px-4 pt-20 pb-10 sm:px-8 lg:min-h-svh lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]"
    >
      <div className="relative z-10 grid justify-items-start gap-6 max-lg:order-2">
        <h1 className="enter text-[clamp(2.5rem,4.5vw,4.25rem)] leading-[1]">Read the expression on any face</h1>
        <p className="enter max-w-[44ch] text-lg text-soft sm:text-xl" style={{ '--delay': '120ms' }}>
          Give FaceSense a photo or a live camera. It finds every face and scores each one across seven expressions.
        </p>
        <div className="enter flex flex-wrap gap-3" style={{ '--delay': '220ms' }}>
          <Link to="/analyze" className={buttonClass()}>Analyze a photo</Link>
          <Link to="/analyze?live" className={buttonClass('quiet')}>Open live camera</Link>
        </div>
        <div className="enter mt-2 grid gap-3" style={{ '--delay': '320ms' }}>
          <div className="flex max-w-xl flex-wrap gap-2" role="group" aria-label="Expression of the 3D face">
            {TOUR.map((name) => (
              <button
                key={name}
                type="button"
                aria-pressed={emotion === name}
                onClick={() => {
                  setPicked(true);
                  setEmotion(name);
                }}
                style={{ '--accent': TONES[name] }}
                className={chipClass}
              >
                {name}
              </button>
            ))}
          </div>
          <p className="min-h-12 max-w-[44ch] text-soft sm:min-h-6">
            The model recognizes {FACES[emotion]} face {percent(RIGHT[emotion])} of the time.
          </p>
        </div>
      </div>
      <div className="relative h-[46svh] min-h-80 max-lg:order-1 lg:h-[min(86svh,54rem)]">
        <div className="halo absolute -inset-[8%]" />
        <FaceMesh weights={{ [emotion]: 1 }} className="size-full" label={`A 3D face with ${FACES[emotion]} expression`} />
      </div>
    </section>
  );
}

function Numbers() {
  const items = [
    [<CountUp key="a" to={unseen.accuracy * 100} format={(value) => `${Math.round(value)}%`} />, 'right on photos it had never seen'],
    [<CountUp key="b" to={unseen.n} />, 'test photos behind that number'],
    [<CountUp key="c" to={5576027} />, 'parameters in two models that vote on every face'],
    [<CountUp key="d" to={7} />, 'expressions scored for every face'],
  ];
  return (
    <section aria-label="In numbers" className="border-y border-edge bg-sheet/50">
      <dl className="mx-auto grid max-w-[90rem] grid-cols-2 gap-x-6 gap-y-8 px-4 py-10 sm:px-8 lg:grid-cols-4">
        {items.map(([number, text], index) => (
          <Reveal key={text} delay={index * 90} className="flex flex-col-reverse justify-end gap-1">
            <dt className="max-w-[24ch] text-soft">{text}</dt>
            <dd className="font-display text-4xl font-bold tracking-tight sm:text-5xl">{number}</dd>
          </Reveal>
        ))}
      </dl>
    </section>
  );
}

/** A portrait goes through the four steps as the visitor scrolls. */
function Journey() {
  const section = useRef(null);
  const [step, setStep] = useState(0);

  useEffect(() => {
    const box = section.current; // the ref is already empty if a last scroll arrives while the page is being left
    const update = () => {
      const { top, height } = box.getBoundingClientRect();
      const part = -top / (height - innerHeight);
      setStep(Math.max(0, Math.min(STEPS.length - 1, Math.floor(part * STEPS.length))));
    };
    update();
    addEventListener('scroll', update, { passive: true });
    addEventListener('resize', update);
    return () => {
      removeEventListener('scroll', update);
      removeEventListener('resize', update);
    };
  }, []);

  function goTo(index) {
    const { top, height } = section.current.getBoundingClientRect();
    scrollTo({ top: scrollY + top + ((index + 0.5) / STEPS.length) * (height - innerHeight) });
  }

  const layer = 'absolute inset-0 size-full transition duration-700 ease-out';
  return (
    <section ref={section} className="relative h-[380svh]">
      <div className="sticky top-0 mx-auto grid h-svh max-w-[90rem] content-center items-center gap-x-16 gap-y-6 px-4 pt-14 sm:px-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="grid gap-4 lg:gap-8">
          <h2 className="text-3xl sm:text-5xl">What happens to a photo</h2>
          <ol className="relative max-lg:min-h-28 lg:grid lg:gap-2">
            {STEPS.map(([title, text], index) => (
              <li
                key={title}
                aria-current={step === index ? 'step' : undefined}
                className={`relative pl-6 transition-opacity duration-500 max-lg:absolute max-lg:inset-0 ${step === index ? '' : 'opacity-0 max-lg:pointer-events-none lg:opacity-60'}`}
              >
                <span className="absolute inset-y-0 left-0 w-1 overflow-hidden rounded bg-well">
                  <span className={`block size-full origin-top bg-accent transition-transform duration-700 ${step >= index ? '' : 'scale-y-0'}`} />
                </span>
                <button type="button" onClick={() => goTo(index)} className="grid min-h-11 w-full gap-1 py-1 text-left">
                  <span className="font-display text-xl font-semibold sm:text-2xl">{title}</span>
                  <span className="max-w-[46ch] text-soft">{text}</span>
                </button>
              </li>
            ))}
          </ol>
        </div>
        <div className="stage relative mx-auto aspect-[512/600] h-[min(54svh,37rem)] max-w-full lg:h-[min(74svh,44rem)]">
          <img
            src="/demo/portrait.jpg"
            alt="Portrait of Rear Admiral Grace Hopper in uniform"
            className={`${layer} origin-[52%_33%] ${step > 0 ? 'scale-[2.4] opacity-0' : ''}`}
          />
          <div className={`${layer} ${step === 0 ? 'reading' : 'opacity-0'}`}>
            {step === 0 && <Ring as="div" on tone="#38bdf8" box={BOX} width={512} height={600} />}
          </div>
          <img src="/demo/face.jpg" alt="" className={`${layer} object-cover ${step === 1 ? '' : 'opacity-0'} ${step < 1 ? 'scale-50' : ''}`} />
          <img src="/demo/input.png" alt="" className={`${layer} object-cover [image-rendering:pixelated] ${step > 1 ? '' : 'opacity-0'} ${step === 3 ? 'scale-110 brightness-40' : ''}`} />
          {step === 3 && (
            <div className="enter absolute inset-0 grid content-center gap-5 p-6 sm:p-10">
              <p>
                <b className="block font-display text-4xl leading-tight sm:text-5xl">Neutral</b>
                63% sure
              </p>
              <Scores scores={SCORES} />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function Accuracy() {
  return (
    <section className="mx-auto grid max-w-[90rem] gap-12 px-4 py-24 sm:px-8 lg:grid-cols-2 lg:gap-20 lg:py-36">
      <Reveal className="grid content-center gap-5">
        <h2 className="text-4xl sm:text-6xl">Right about six times in ten</h2>
        <p className="max-w-[50ch] text-lg text-soft">
          Happy and surprised faces are easy. Fear is missed more often than it is found. FaceSense reads what a face
          shows, not what a person feels, so do not use it to judge anyone.
        </p>
        <Link to="/insights" className={`${buttonClass('quiet')} justify-self-start`}>See every mistake it makes</Link>
      </Reveal>
      <Reveal delay={120} className="panel p-6 sm:p-8">
        <dl className="grid gap-5">
          {BEST_FIRST.map((label, index) => (
            <div key={label} style={{ '--tone': TONES[label], '--row': index }} className="best grid grid-cols-[1fr_auto] gap-x-3 gap-y-2">
              <dt className="font-medium capitalize">{label}</dt>
              <dd className="tabular-nums">{percent(RIGHT[label])}</dd>
              <span className="bar col-span-2" aria-hidden="true"><i style={{ '--value': RIGHT[label] }} /></span>
            </div>
          ))}
        </dl>
        <p className="mt-6 text-sm text-soft">Share of each expression named correctly, on the full FER2013 test set</p>
      </Reveal>
    </section>
  );
}

/** The visitor does the model's job: name the expression on the 3D face. */
function YourTurn({ isAuthenticated }) {
  const [shown, setShown] = useState('fear');
  const [guess, setGuess] = useState(null);

  function another() {
    const others = EMOTIONS.filter((name) => name !== shown);
    setShown(others[Math.floor(Math.random() * others.length)]);
    setGuess(null);
  }

  const tone = guess ? TONES[shown] : TONES.neutral;
  return (
    <section className="mx-auto max-w-[90rem] px-4 pb-24 sm:px-8" style={{ '--tone': tone }}>
      <Reveal className="stage dark grid items-center lg:grid-cols-2">
        <div className="relative h-80 sm:h-[30rem] lg:h-[36rem]">
          <div className="halo absolute inset-0" />
          <FaceMesh weights={{ [shown]: 1 }} className="size-full" label="A 3D face with an expression for you to name" />
        </div>
        <div className="grid content-center gap-6 p-6 sm:p-12 lg:pl-0">
          <h2 className="text-4xl sm:text-5xl">Your turn. What is this face showing?</h2>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Your answer">
            {EMOTIONS.map((name) => (
              <button
                key={name}
                type="button"
                disabled={Boolean(guess)}
                aria-pressed={guess === name}
                onClick={() => setGuess(name)}
                className={`${chipClass} ${guess && name === shown ? 'border-(--tone)! bg-(--tone)! text-film!' : ''}`}
              >
                {name}
              </button>
            ))}
          </div>
          <div aria-live="polite" className="min-h-28">
            {guess ? (
              <div className="enter grid justify-items-start gap-4">
                <p className="text-lg">
                  {guess === shown ? 'Yes, ' : 'It was '}
                  <b className="text-(--tone)">{shown}</b>. The model gets {FACES[shown]} face right {percent(RIGHT[shown])} of the time.
                </p>
                <button type="button" className={buttonClass()} onClick={another}>Show me another</button>
              </div>
            ) : (
              <p className="max-w-[48ch] text-lg text-soft">
                When the model gets your photo wrong, tell it. An administrator checks every correction before it joins
                the training photos.{' '}
                {!isAuthenticated && <Link className="link text-ink" to="/register">Create an account</Link>}
              </p>
            )}
          </div>
        </div>
      </Reveal>
    </section>
  );
}

export default function LandingPage() {
  const { isAuthenticated, isLoading } = useAuth();
  return (
    <div className="dark overflow-x-clip bg-ground text-ink">
      <header className="fixed inset-x-0 top-0 z-20 bg-linear-to-b from-ground from-40% to-transparent">
        <div className="mx-auto flex max-w-[90rem] items-center justify-between gap-6 px-4 py-3 sm:px-8">
          <Logo />
          <nav aria-label="Main" className="flex items-center gap-1 font-medium sm:gap-2">
            <Link to="/insights" className="grid min-h-11 content-center px-3 hover:text-accent">Model</Link>
            <Link to={isAuthenticated ? '/history' : '/login'} className={`grid min-h-11 content-center px-3 hover:text-accent ${isLoading ? 'invisible' : ''}`}>
              {isAuthenticated ? 'History' : 'Sign in'}
            </Link>
            <Link to="/analyze" className={`${buttonClass()} max-sm:hidden`}>Open the app</Link>
          </nav>
        </div>
      </header>

      <main>
        <Hero />
        <Numbers />
        <Journey />
        <Accuracy />
        <YourTurn isAuthenticated={isAuthenticated} />
      </main>

      <footer className="border-t border-edge">
        <div className="mx-auto flex max-w-[90rem] flex-wrap justify-between gap-x-8 gap-y-2 px-4 py-8 text-soft sm:px-8">
          <p>
            Built by Mohamed Alaa. <a className="link" href="https://github.com/MohameedAlaa/FaceSense-AI">Source on GitHub</a>
          </p>
          <p>Portrait of Grace Hopper: US Navy, public domain</p>
        </div>
      </footer>
    </div>
  );
}
