import Image from "next/image";
import { Building2, HeartHandshake, Church, Globe2, Landmark, Sparkles } from "lucide-react";
import PageHero from "@/components/site/PageHero";
import { Card, Container, IconBadge, Section } from "@/components/site/primitives";
import Reveal from "@/components/site/Reveal";
import { getChurchDetails } from "@/lib/church-details";
import { FUNDS, type FundKey } from "@/lib/church-details-data";
import CopyButton from "./CopyButton";
import givingImage from "../../../public/headers/offering.png";
import bankLogo from "../../../public/headers/zenith-logo.jpg";

export const metadata = {
  alternates: { canonical: "/online-giving" },
  title: "Giving & Partnership",
  description: "Give your tithes, offerings and seeds to RCCG Beautiful Gate Parish by bank transfer.",
};

const fundIcons: Record<FundKey, React.ReactNode> = {
  titheAndOffering: <Church />,
  building: <Building2 />,
  welfare: <HeartHandshake />,
  mission: <Globe2 />,
  youth: <Sparkles />,
};

// Accounts come from the dashboard's "Church details" tab (or the built-in defaults).
export default async function Page() {
  const { bankAccounts } = await getChurchDetails();
  const visibleFunds = FUNDS.map((fund) => ({ ...fund, icon: fundIcons[fund.key], accounts: bankAccounts.filter((a) => a.fund === fund.key) })).filter(
    (fund) => fund.accounts.length > 0
  );

  return (
    <>
      <PageHero
        image={givingImage}
        soft
        eyebrow="Giving & partnership"
        title="Give generously, joyfully"
        description="Thank you for partnering with us to advance the Kingdom. Give securely by bank transfer to any of the accounts below."
      />

      <Section>
        <Container>
          <Reveal>
            <blockquote className="mx-auto max-w-3xl text-center">
              <p className="font-display text-2xl leading-snug text-ink sm:text-3xl">
                “Give, and it will be given to you. A good measure, pressed down, shaken together and running over,
                will be poured into your lap.”
              </p>
              <cite className="mt-4 block text-sm font-semibold tracking-[0.18em] text-gold-deep uppercase not-italic">
                Luke 6:38
              </cite>
            </blockquote>
          </Reveal>

          <div className="mt-20 grid gap-6 md:grid-cols-2">
            {visibleFunds.map((fund, i) => (
              <Reveal key={fund.key} delay={i * 0.06} className={i === 0 ? "md:col-span-2" : ""}>
                <Card className="h-full">
                  <div className="flex items-start gap-4">
                    <IconBadge>{fund.icon}</IconBadge>
                    <div>
                      <h2 className="font-display text-2xl font-medium text-ink">{fund.title}</h2>
                      <p className="mt-1 text-stone">{fund.body}</p>
                    </div>
                  </div>
                  <div className={`mt-6 grid gap-4 ${i === 0 ? "lg:grid-cols-2" : ""}`}>
                    {fund.accounts.map((account) => {
                      const number = account.accountNumber;
                      return (
                        <div key={number + account.label} className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl bg-sand p-4">
                          {/zenith/i.test(account.bank) ? (
                            <Image src={bankLogo} alt={account.bank} width={48} height={48} className="size-12 rounded-xl bg-white object-contain p-1" />
                          ) : (
                            <span className="flex size-12 items-center justify-center rounded-xl bg-white text-royal" aria-hidden>
                              <Landmark className="size-6" />
                            </span>
                          )}
                          <div className="min-w-[11rem] flex-1">
                            <p className="text-xs font-semibold tracking-wider text-stone uppercase">
                              {account.bank} · {account.label}
                            </p>
                            <p className="mt-0.5 font-display text-2xl tracking-wider whitespace-nowrap text-ink tabular-nums">{number}</p>
                            <p className="truncate text-sm text-stone">{account.accountName}</p>
                          </div>
                          <CopyButton value={number} label={`${fund.title} account number`} />
                        </div>
                      );
                    })}
                  </div>
                </Card>
              </Reveal>
            ))}
          </div>

          <p className="mx-auto mt-12 max-w-2xl text-center text-sm text-stone">
            Please include a short description with your transfer (e.g. &ldquo;Tithe&rdquo; or &ldquo;Building&rdquo;). For
            other ways to give, contact the church office.
          </p>
        </Container>
      </Section>
    </>
  );
}
