declare module '@coflyn/scrapr/lib/spotify/spotmate/index.js' {
  const spotmate: {
    scrape(url: string): Promise<unknown>;
  };

  export default spotmate;
}
