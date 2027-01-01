import type { APIRoute, InferGetStaticPropsType } from "astro";
import { drawShareImage } from "../../components/share-image";
import { loadCountries } from "../../content/load-countries";
import { describeShare } from "../../content/share";
import { utcToday } from "../../domain/confidence";

export async function getStaticPaths() {
  const countries = await loadCountries();
  return countries.map((country) => ({
    params: { slug: country.slug },
    props: { country },
  }));
}

type Props = InferGetStaticPropsType<typeof getStaticPaths>;

export const GET: APIRoute<Props> = async ({ props: { country } }) => {
  const share = describeShare(country, utcToday());
  const image = await drawShareImage(country.name, share);
  return new Response(new Uint8Array(image), {
    headers: { "Content-Type": "image/png" },
  });
};
