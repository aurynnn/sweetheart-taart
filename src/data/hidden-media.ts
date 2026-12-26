// Gallery photos the owner doesn't want on the site. The files stay in the R2 bucket;
// remove a line to show the photo again. Matched on the post id in the file name.
const HIDDEN_IDS = [
  // Personal photos, notices and other non-cake pictures
  '3149764723389805136', // two people on a painted floor
  '3149764723289287545', // couple selfie
  '3141647574385420847', // "Recharge till 19th of juli!"
  '3048270887778698029', // giveaway winners screenshot
  '2751740368234247876', // holding the Sweetheart sign
  '2740699391394839043', // sunset
  '2500951879031209480', // Valentine's text list
  '2490736482466362905', // high tea menu
  '2487875365742099843', // "internet doesn't exist yet" meme
  '2471786968971961240', // high tea menu
  // Baking in progress
  '1933599600951067264', // chocolate cake on a garden table
  '1929063346980547340', // deer cookies on the oven mat
  '1929059188118455173', // chocolate cake in the tin
  '1929058374885019721', // deer cookie dough
  '1929014744526619541', // chocolate in a pan
];

export const isHidden = (path: string) => HIDDEN_IDS.some((id) => path.includes(`_${id}_`));
