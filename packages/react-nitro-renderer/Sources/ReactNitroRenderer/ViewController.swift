//
//  ViewController.swift
//  ReactNitroRenderer
//
//  Created by Marc Rousavy on 18.09.26.
//

public protocol ViewController {
  associatedtype ViewControllerType: PlatformViewController
  var viewController: ViewControllerType { get }
}
