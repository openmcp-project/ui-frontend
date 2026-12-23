import IllustrationMessageDesign from '@ui5/webcomponents-fiori/dist/types/IllustrationMessageDesign.js';
import IllustrationMessageType from '@ui5/webcomponents-fiori/dist/types/IllustrationMessageType.js';
import { IllustratedMessage, UI5WCSlotsNode } from '@ui5/webcomponents-react';
import { Button } from '../Button';
import ButtonDesign from '@ui5/webcomponents/dist/types/ButtonDesign.js';
import '@ui5/webcomponents-fiori/dist/illustrations/AllIllustrations.js';
import { ReactElement } from 'react';
import { FlexBox } from '../FlexBox';

type InfoBannerProps = {
  title: string;
  subtitle: string | UI5WCSlotsNode;
  illustrationName: IllustrationMessageType; // e.g. 'NoData', 'SimpleError', etc.
  compact?: boolean;
  help?: {
    link: string;
    buttonText: string;
    buttonIcon?: string;
  };
  button?: ReactElement;
};

export const IllustratedBanner = ({
  title,
  subtitle: subtitleProp,
  illustrationName,
  help,
  button,
  compact = false,
}: InfoBannerProps) => {
  let subtitleText, subtitleNode;
  if (typeof subtitleProp === 'string') {
    subtitleText = subtitleProp;
  } else {
    subtitleNode = subtitleProp;
  }

  return (
    <FlexBox direction="Column" alignItems="Center">
      <IllustratedMessage
        design={compact ? IllustrationMessageDesign.Small : IllustrationMessageDesign.Large}
        name={illustrationName}
        titleText={title}
        subtitleText={subtitleText}
        subtitle={subtitleNode}
      />
      {help && (
        <a href={help.link} target="_blank" rel="noreferrer">
          <Button
            design={ButtonDesign.Transparent}
            icon={help.buttonIcon ? help.buttonIcon : 'sap-icon://question-mark'}
          >
            {help.buttonText}
          </Button>
        </a>
      )}
      {button}
    </FlexBox>
  );
};
